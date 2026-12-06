import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import {
  alertDeliveries,
  deals,
  flavors,
  priceHistory,
  retailerForecasts,
  retailers,
  syncRuns,
} from "@/db/schema";
import {
  computeDealMetrics,
  getAldiRegionForPlz,
  matchesPlzScope,
  type AppMode,
} from "@/lib/pricing";
import type { DealsApiResponse, EnrichedDealDTO } from "@/components/types";
import {
  MIN_PLAUSIBLE_PRICE_PER_CAN,
  detectRetailerId,
  toBerlinIsoDate,
} from "@/lib/scrapers/parser";
import { desc, eq } from "drizzle-orm";

const SOURCE_PRIORITY: Record<string, number> = {
  community: 4,
  kaufda: 3,
  marktguru: 2,
  aktionspreis: 1,
  seed: 0,
};

function mergeScopes(a: string, b: string): string {
  if (a === "DE" || b === "DE") return "DE";
  const set = new Set(
    [...a.split(","), ...b.split(",")].map((s) => s.trim()).filter(Boolean)
  );
  return Array.from(set).sort().join(",");
}

function mergeFlavorLists(a: string[], b: string[]): string[] {
  const combined = Array.from(new Set([...a, ...b]));
  if (combined.length > 1 && combined.includes("all-varieties")) {
    return combined;
  }
  return combined.length > 0 ? combined : ["all-varieties"];
}

function getBestPerCan(d: EnrichedDealDTO): number {
  const pack = Math.max(1, d.packSize || 1);
  const prices = [d.regularSalePrice, d.appPrice].filter(
    (v): v is number => v != null && v > 0
  );
  if (prices.length === 0) return 99;
  return Math.min(...prices) / pack;
}

/**
 * Deduplicates deals cleanly so the user NEVER sees awkward duplicate rows
 * for the same supermarket:
 * 1) Same retailer + same time bucket (today vs upcoming) + same packSize:
 *    - If one row is regular-only and the other is app-only, merge them into
 *      ONE dual-price row (regularSalePrice + appPrice)!
 *    - If both are from different sources (e.g. Marktguru 8,89€ vs Aktionspreis 8,80€
 *      or two nearby PLZs), merge into the higher-priority source (community > marktguru > aktionspreis).
 * 2) Same retailer + same time bucket + nearly identical per-can price (within €0.04):
 *    - Also merge so rounding or 10er-Pack vs single-can label diffs don't create duplicates.
 */
function deduplicateDeals(
  items: EnrichedDealDTO[],
  todayStr: string,
  appMode: AppMode,
  ownedApps: string[]
): EnrichedDealDTO[] {
  // Sort highest priority first so canonical base row is always the richest source
  const sorted = [...items].sort((a, b) => {
    const pDiff = (SOURCE_PRIORITY[b.source] ?? 0) - (SOURCE_PRIORITY[a.source] ?? 0);
    if (pDiff !== 0) return pDiff;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  const merged: EnrichedDealDTO[] = [];

  for (const candidate of sorted) {
    const candBucket = candidate.validFrom > todayStr ? "upcoming" : "today";
    const candPerCan = getBestPerCan(candidate);

    const matchIndex = merged.findIndex((existing) => {
      if (existing.retailerId !== candidate.retailerId) return false;
      const existBucket = existing.validFrom > todayStr ? "upcoming" : "today";
      const existPerCan = getBestPerCan(existing);

      // Same retailer + exact same end date (same weekly flyer) + same pack/price -> always merge
      // even if one provider starts Monday and another starts Thursday!
      if (
        existing.validTo === candidate.validTo &&
        existing.packSize === candidate.packSize &&
        Math.abs(existPerCan - candPerCan) <= 0.04
      ) {
        return true;
      }

      if (existBucket !== candBucket) return false;

      // Exact same pack size in the same week -> always merge (either duplicate or normal+app split!)
      if (existing.packSize === candidate.packSize) {
        return true;
      }

      // Different pack size label, but virtually the same per-can price (within 4 cents) -> duplicate!
      if (Math.abs(existPerCan - candPerCan) <= 0.04) {
        return true;
      }

      return false;
    });

    if (matchIndex === -1) {
      merged.push(candidate);
      continue;
    }

    const base = merged[matchIndex];

    // Combine regular & app prices if one source only had regular and the other only had app
    let regularSalePrice = base.regularSalePrice;
    let appPrice = base.appPrice;
    let appName = base.appName;
    let appCondition = base.appCondition;

    if (base.packSize === candidate.packSize) {
      if (regularSalePrice == null && candidate.regularSalePrice != null) {
        regularSalePrice = candidate.regularSalePrice;
      }
      if (
        appPrice == null &&
        candidate.appPrice != null &&
        (regularSalePrice == null || candidate.appPrice < regularSalePrice)
      ) {
        appPrice = candidate.appPrice;
        appName = appName || candidate.appName;
        appCondition = appCondition || candidate.appCondition;
      }
    }

    if (regularSalePrice != null && appPrice != null && appPrice >= regularSalePrice) {
      appPrice = null;
      appName = null;
      appCondition = null;
    }

    const requiresApp = regularSalePrice == null && appPrice != null;
    const updatedRow: EnrichedDealDTO = {
      ...base,
      regularSalePrice,
      appPrice,
      requiresApp,
      appName,
      appCondition,
      uvpPrice: base.uvpPrice ?? candidate.uvpPrice,
      sourceUrl: base.sourceUrl || candidate.sourceUrl,
      imageUrl: base.imageUrl || candidate.imageUrl,
      description:
        (base.description?.length ?? 0) >= (candidate.description?.length ?? 0)
          ? base.description
          : candidate.description,
      flavorSlugs: mergeFlavorLists(base.flavorSlugs, candidate.flavorSlugs),
      plzScope: mergeScopes(base.plzScope, candidate.plzScope),
      validFrom: base.validFrom,
      validTo: base.validTo,
      confirmations: Math.max(base.confirmations, candidate.confirmations),
      metrics: computeDealMetrics(
        {
          ...base,
          regularSalePrice,
          appPrice,
          requiresApp,
          appName,
          uvpPrice: base.uvpPrice ?? candidate.uvpPrice,
        },
        { appMode, ownedApps }
      ),
    };

    merged[matchIndex] = updatedRow;
  }

  return merged;
}

export async function queryDealsPayload(options?: {
  plz?: string;
  appMode?: AppMode;
  ownedApps?: string[];
  retailer?: string;
  flavor?: string;
  search?: string;
  sort?: string;
}): Promise<DealsApiResponse> {
  await ensureDbReady();

  const plz = options?.plz?.trim() || "40547,40549";
  const appMode: AppMode = options?.appMode || "all";
  const ownedApps = options?.ownedApps || [];
  const retailerFilter = options?.retailer || "all";
  const flavorFilter = options?.flavor || "all";
  const search = (options?.search || "").trim().toLowerCase();
  const sort = options?.sort || "price";

  const [
    allRetailers,
    allFlavors,
    rawDeals,
    rawForecasts,
    rawHistory,
    recentSyncs,
    pendingBrowserAlerts,
  ] = await Promise.all([
    db.select().from(retailers),
    db.select().from(flavors),
    db.select().from(deals).where(eq(deals.isActive, true)).orderBy(desc(deals.updatedAt)),
    db.select().from(retailerForecasts),
    db.select().from(priceHistory).orderBy(desc(priceHistory.recordedDate)).limit(60),
    db.select().from(syncRuns).orderBy(desc(syncRuns.id)).limit(8),
    db
      .select()
      .from(alertDeliveries)
      .where(eq(alertDeliveries.status, "browser_pending"))
      .orderBy(desc(alertDeliveries.id))
      .limit(10),
  ]);

  const retailerMap = new Map(allRetailers.map((r) => [r.id, r]));
  const todayStr = toBerlinIsoDate(new Date().toISOString());

  const matchingDeals: EnrichedDealDTO[] = [];
  for (const rawDeal of rawDeals) {
    if (rawDeal.source === "seed") continue;
    if (rawDeal.validTo < todayStr) continue;

    // Defense-in-depth sanitizer for legacy/corrupted DB rows before a re-sync runs:
    // 1) Remap "other" rows that clearly belong to a known chain via appName/description
    // 2) Drop implausible sub-€0.45/can prices (e.g. mistakenly parsed €0.10 cashback)
    let effectiveRetailerId = rawDeal.retailerId;
    if (effectiveRetailerId === "other") {
      const inferred = detectRetailerId(
        "",
        `${rawDeal.appName || ""} ${rawDeal.appCondition || ""} ${rawDeal.description || ""}`
      );
      if (inferred !== "other") effectiveRetailerId = inferred;
    }

    const pack = Math.max(1, rawDeal.packSize || 1);
    const sanitizedRegular =
      rawDeal.regularSalePrice != null &&
      rawDeal.regularSalePrice / pack >= MIN_PLAUSIBLE_PRICE_PER_CAN
        ? rawDeal.regularSalePrice
        : null;
    let sanitizedApp =
      rawDeal.appPrice != null &&
      rawDeal.appPrice / pack >= MIN_PLAUSIBLE_PRICE_PER_CAN
        ? rawDeal.appPrice
        : null;
    if (sanitizedRegular != null && sanitizedApp != null && sanitizedApp >= sanitizedRegular) {
      sanitizedApp = null;
    }
    if (sanitizedRegular == null && sanitizedApp == null) continue;

    const deal = {
      ...rawDeal,
      retailerId: effectiveRetailerId,
      regularSalePrice: sanitizedRegular,
      appPrice: sanitizedApp,
      requiresApp: sanitizedRegular == null && sanitizedApp != null,
    };

    const retailer = retailerMap.get(deal.retailerId);
    if (!retailer) continue;
    if (!matchesPlzScope(deal.plzScope, plz)) continue;

    let parsedFlavors: string[] = ["all-varieties"];
    try {
      parsedFlavors = JSON.parse(deal.flavorSlugs || '["all-varieties"]');
    } catch {
      parsedFlavors = ["all-varieties"];
    }

    const metrics = computeDealMetrics(deal, { appMode, ownedApps });
    matchingDeals.push({
      ...deal,
      flavorSlugs: parsedFlavors,
      retailer,
      metrics,
    });
  }

  const deduped = deduplicateDeals(matchingDeals, todayStr, appMode, ownedApps);

  const filtered = deduped.filter((d) => {
    if (!d.metrics.eligibleForMode) return false;
    if (retailerFilter !== "all" && d.retailerId !== retailerFilter) return false;
    if (
      flavorFilter !== "all" &&
      flavorFilter !== "all-varieties" &&
      !d.flavorSlugs.includes("all-varieties") &&
      !d.flavorSlugs.includes(flavorFilter)
    ) {
      return false;
    }
    if (search) {
      const hay = `${d.title} ${d.description || ""} ${d.retailer.name} ${d.appName || ""} ${d.flavorSlugs.join(" ")}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (sort === "discount") {
      return (b.metrics.discountPercent ?? 0) - (a.metrics.discountPercent ?? 0);
    }
    if (sort === "ending") {
      return a.validTo.localeCompare(b.validTo);
    }
    if (sort === "newest") {
      return b.createdAt.localeCompare(a.createdAt);
    }
    const pa = a.metrics.effectivePerCan ?? 99;
    const pb = b.metrics.effectivePerCan ?? 99;
    if (pa !== pb) return pa - pb;
    return a.validFrom.localeCompare(b.validFrom);
  });

  // Regional forecast list (exclude retailers that already have an active/upcoming deal)
  const activeRetailerIds = new Set(deduped.map((d) => d.retailerId));
  const firstPlz = plz.split(/[,\s]+/)[0] || "";
  const aldiRegion = getAldiRegionForPlz(firstPlz);

  const forecasts = rawForecasts
    .filter((f) => !activeRetailerIds.has(f.retailerId))
    .map((f) => {
      const retailer = retailerMap.get(f.retailerId);
      if (!retailer) return null;
      if (aldiRegion === "south" && f.retailerId === "aldi-nord") return null;
      if (aldiRegion === "north" && f.retailerId === "aldi-sued") return null;
      return { ...f, retailer };
    })
    .filter((f): f is NonNullable<typeof f> => f !== null)
    .sort((a, b) => {
      const order = [
        "rewe",
        "kaufland",
        "edeka",
        "aldi-sued",
        "aldi-nord",
        "netto",
        "trinkgut",
        "hit",
        "norma",
        "action",
        "getraenke-hoffmann",
        "combi",
      ];
      const ia = order.indexOf(a.retailerId);
      const ib = order.indexOf(b.retailerId);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  const noAppPrices = filtered
    .map((d) => d.metrics.regularPerCan)
    .filter((p): p is number => p != null);
  const appPrices = filtered
    .map((d) => d.metrics.appPerCan)
    .filter((p): p is number => p != null);

  return {
    deals: filtered,
    forecasts,
    priceHistory: rawHistory.reverse(),
    stats: {
      totalDeals: filtered.length,
      todayDealsCount: filtered.filter((d) => d.validFrom <= todayStr).length,
      upcomingDealsCount: filtered.filter((d) => d.validFrom > todayStr).length,
      bestNoAppPerCan: noAppPrices.length > 0 ? Math.min(...noAppPrices) : null,
      bestAppPerCan: appPrices.length > 0 ? Math.min(...appPrices) : null,
      appOnlyCount: filtered.filter((d) => d.requiresApp).length,
      noAppCount: filtered.filter((d) => d.metrics.canBuyWithoutApp).length,
    },
    retailers: allRetailers,
    flavors: allFlavors.map((f) => ({
      ...f,
      keywords: JSON.parse(f.keywords) as string[],
    })),
    recentSyncs,
    pendingBrowserAlerts,
  };
}
