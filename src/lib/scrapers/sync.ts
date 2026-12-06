import crypto from "node:crypto";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import {
  deals,
  priceHistory,
  retailerForecasts,
  syncRuns,
  trackedPlzs,
  type Deal,
} from "@/db/schema";
import { evaluateAlertsForDeals } from "@/lib/alerts/dispatcher";
import {
  fetchAktionspreisData,
  type ScrapedForecast,
} from "./providers/aktionspreis";
import { fetchKaufdaDeals } from "./providers/kaufda";
import { fetchMarktguruDeals } from "./providers/marktguru";
import { toBerlinIsoDate, type ScrapedDeal } from "./parser";
import { and, eq, lt } from "drizzle-orm";

export interface SyncProviderSummary {
  provider: string;
  status: "success" | "error";
  dealsFound: number;
  dealsUpserted: number;
  errorMessage?: string;
}

export interface SyncSummary {
  plz: string;
  providers: SyncProviderSummary[];
  totalUpserted: number;
  forecastsUpdated: number;
  alertsTriggered: number;
  finishedAt: string;
}

function mergePlzScopes(a: string, b: string): string {
  if (a === "DE" || b === "DE") return "DE";
  const set = new Set(
    [...a.split(","), ...b.split(",")].map((s) => s.trim()).filter(Boolean)
  );
  return Array.from(set).sort().join(",");
}

async function upsertForecasts(items: ScrapedForecast[]): Promise<number> {
  const now = new Date().toISOString();
  for (const f of items) {
    await db
      .insert(retailerForecasts)
      .values({
        retailerId: f.retailerId,
        lastPrice: f.lastPrice,
        lastSeenText: f.lastSeenText,
        nextForecastText: f.nextForecastText,
        prospektUrl: f.prospektUrl,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: retailerForecasts.retailerId,
        set: {
          lastPrice: f.lastPrice,
          lastSeenText: f.lastSeenText,
          nextForecastText: f.nextForecastText,
          prospektUrl: f.prospektUrl,
          updatedAt: now,
        },
      });
  }
  return items.length;
}

async function upsertScrapedDeals(scraped: ScrapedDeal[]): Promise<Deal[]> {
  const now = new Date().toISOString();
  const upsertedDeals: Deal[] = [];

  for (const item of scraped) {
    const existing = await db
      .select()
      .from(deals)
      .where(
        and(
          eq(deals.source, item.source),
          eq(deals.externalId, item.externalId)
        )
      );

    if (existing.length > 0) {
      const current = existing[0];
      const mergedScope = mergePlzScopes(current.plzScope, item.plzScope);
      await db
        .update(deals)
        .set({
          retailerId: item.retailerId,
          title: item.title,
          description: item.description,
          productLine: item.productLine,
          flavorSlugs: JSON.stringify(item.flavorSlugs),
          packSize: item.packSize,
          canVolumeMl: item.canVolumeMl,
          regularSalePrice: item.regularSalePrice,
          appPrice: item.appPrice,
          uvpPrice: item.uvpPrice,
          requiresApp: item.requiresApp,
          appName: item.appName,
          appCondition: item.appCondition,
          pfandPerCan: item.pfandPerCan,
          plzScope: mergedScope,
          validFrom: item.validFrom,
          validTo: item.validTo,
          sourceUrl: item.sourceUrl,
          imageUrl: item.imageUrl,
          isActive: true,
          updatedAt: now,
        })
        .where(eq(deals.id, current.id));

      const refreshed = await db.select().from(deals).where(eq(deals.id, current.id));
      if (refreshed[0]) upsertedDeals.push(refreshed[0]);
    } else {
      const id = `${item.source}-${crypto.createHash("sha1").update(item.externalId).digest("hex").slice(0, 12)}`;
      const row: Deal = {
        id,
        retailerId: item.retailerId,
        title: item.title,
        description: item.description,
        productLine: item.productLine,
        flavorSlugs: JSON.stringify(item.flavorSlugs),
        packSize: item.packSize,
        canVolumeMl: item.canVolumeMl,
        regularSalePrice: item.regularSalePrice,
        appPrice: item.appPrice,
        uvpPrice: item.uvpPrice,
        requiresApp: item.requiresApp,
        appName: item.appName,
        appCondition: item.appCondition,
        pfandPerCan: item.pfandPerCan,
        plzScope: item.plzScope,
        validFrom: item.validFrom,
        validTo: item.validTo,
        source: item.source,
        externalId: item.externalId,
        sourceUrl: item.sourceUrl,
        imageUrl: item.imageUrl,
        confirmations: 0,
        reports: 0,
        submittedBy: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      await db.insert(deals).values(row);
      upsertedDeals.push(row);
    }
  }

  return upsertedDeals;
}

export async function runLiveSync(plzInput?: string): Promise<SyncSummary> {
  await ensureDbReady();
  const parsedPlzs = (plzInput || process.env.DEFAULT_PLZ || "40547,40549")
    .split(/[,\s]+/)
    .map((p) => p.trim())
    .filter((p) => /^\d{5}$/.test(p));
  const plzs = parsedPlzs.length > 0 ? parsedPlzs : ["40547", "40549"];
  const plz = plzs.join(",");

  const today = toBerlinIsoDate(new Date().toISOString());

  // Deactivate expired offers
  await db
    .update(deals)
    .set({ isActive: false })
    .where(and(lt(deals.validTo, today), eq(deals.isActive, true)));

  const summaries: SyncProviderSummary[] = [];
  const allUpserted: Deal[] = [];
  let forecastsUpdated = 0;

  // 1. Marktguru (PLZ-specific regional brochure API)
  {
    const startedAt = new Date().toISOString();
    try {
      const scraped: ScrapedDeal[] = [];
      for (const p of plzs) {
        const items = await fetchMarktguruDeals(p);
        scraped.push(...items);
      }
      const upserted = await upsertScrapedDeals(scraped);
      allUpserted.push(...upserted);

      await db.insert(syncRuns).values({
        provider: "marktguru",
        plz,
        status: "success",
        dealsFound: scraped.length,
        dealsUpserted: upserted.length,
        alertsTriggered: 0,
        errorMessage: null,
        startedAt,
        finishedAt: new Date().toISOString(),
      });

      summaries.push({
        provider: "marktguru",
        status: "success",
        dealsFound: scraped.length,
        dealsUpserted: upserted.length,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await db.insert(syncRuns).values({
        provider: "marktguru",
        plz,
        status: "error",
        dealsFound: 0,
        dealsUpserted: 0,
        alertsTriggered: 0,
        errorMessage: message,
        startedAt,
        finishedAt: new Date().toISOString(),
      });
      summaries.push({
        provider: "marktguru",
        status: "error",
        dealsFound: 0,
        dealsUpserted: 0,
        errorMessage: message,
      });
    }
  }

  // 2. kaufDA (nationwide offers + explicit retailer-app conditions & brochure page links)
  {
    const startedAt = new Date().toISOString();
    try {
      const scraped = await fetchKaufdaDeals();
      const upserted = await upsertScrapedDeals(scraped);
      allUpserted.push(...upserted);

      await db.insert(syncRuns).values({
        provider: "kaufda",
        plz,
        status: "success",
        dealsFound: scraped.length,
        dealsUpserted: upserted.length,
        alertsTriggered: 0,
        errorMessage: null,
        startedAt,
        finishedAt: new Date().toISOString(),
      });

      summaries.push({
        provider: "kaufda",
        status: "success",
        dealsFound: scraped.length,
        dealsUpserted: upserted.length,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await db.insert(syncRuns).values({
        provider: "kaufda",
        plz,
        status: "error",
        dealsFound: 0,
        dealsUpserted: 0,
        alertsTriggered: 0,
        errorMessage: message,
        startedAt,
        finishedAt: new Date().toISOString(),
      });
      summaries.push({
        provider: "kaufda",
        status: "error",
        dealsFound: 0,
        dealsUpserted: 0,
        errorMessage: message,
      });
    }
  }

  // 3. Aktionspreis (nationwide + chain deals & retailer forecasts)
  {
    const startedAt = new Date().toISOString();
    try {
      const ap = await fetchAktionspreisData();
      const upserted = await upsertScrapedDeals(ap.deals);
      forecastsUpdated = await upsertForecasts(ap.forecasts);
      allUpserted.push(...upserted);

      await db.insert(syncRuns).values({
        provider: "aktionspreis",
        plz,
        status: "success",
        dealsFound: ap.deals.length,
        dealsUpserted: upserted.length,
        alertsTriggered: 0,
        errorMessage: null,
        startedAt,
        finishedAt: new Date().toISOString(),
      });

      summaries.push({
        provider: "aktionspreis",
        status: "success",
        dealsFound: ap.deals.length,
        dealsUpserted: upserted.length,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await db.insert(syncRuns).values({
        provider: "aktionspreis",
        plz,
        status: "error",
        dealsFound: 0,
        dealsUpserted: 0,
        alertsTriggered: 0,
        errorMessage: message,
        startedAt,
        finishedAt: new Date().toISOString(),
      });
      summaries.push({
        provider: "aktionspreis",
        status: "error",
        dealsFound: 0,
        dealsUpserted: 0,
        errorMessage: message,
      });
    }
  }

  // Record priceHistory snapshot
  if (allUpserted.length > 0) {
    const byRetailer = new Map<string, { noApp: number | null; app: number | null }>();
    for (const d of allUpserted) {
      const pack = Math.max(1, d.packSize || 1);
      const noApp = d.regularSalePrice != null ? d.regularSalePrice / pack : null;
      const app = d.appPrice != null ? d.appPrice / pack : null;
      const prev = byRetailer.get(d.retailerId) ?? { noApp: null, app: null };
      byRetailer.set(d.retailerId, {
        noApp: noApp != null ? (prev.noApp == null ? noApp : Math.min(prev.noApp, noApp)) : prev.noApp,
        app: app != null ? (prev.app == null ? app : Math.min(prev.app, app)) : prev.app,
      });
    }

    for (const [retailerId, best] of byRetailer.entries()) {
      await db.insert(priceHistory).values({
        retailerId,
        recordedDate: today,
        bestNoAppPricePerCan: best.noApp ? Math.round(best.noApp * 100) / 100 : null,
        bestAppPricePerCan: best.app ? Math.round(best.app * 100) / 100 : null,
        source: "live_sync",
      });
    }
  }

  const alertsTriggered = await evaluateAlertsForDeals(allUpserted);
  const finishedAt = new Date().toISOString();

  // Persist tracked PLZs & update their lastSyncedAt timestamp
  for (const p of plzs) {
    await db
      .insert(trackedPlzs)
      .values({
        plz: p,
        lastSyncedAt: finishedAt,
        createdAt: finishedAt,
      })
      .onConflictDoUpdate({
        target: trackedPlzs.plz,
        set: { lastSyncedAt: finishedAt },
      });
  }

  return {
    plz,
    providers: summaries,
    totalUpserted: allUpserted.length,
    forecastsUpdated,
    alertsTriggered,
    finishedAt,
  };
}

const inFlightPlzSyncs = new Map<string, Promise<SyncSummary>>();

/**
 * Registers user-entered 5-digit PLZs in `tracked_plzs` so they stay synced
 * automatically in the background, and runs an immediate live sync for any PLZ
 * that has not been synced within `staleMinutes`.
 */
export async function ensurePlzsSynced(
  plzInput: string,
  staleMinutes = 60
): Promise<{ syncedNow: boolean; plzs: string[] }> {
  await ensureDbReady();

  const plzs = Array.from(
    new Set(
      (plzInput || "")
        .split(/[,\s]+/)
        .map((p) => p.trim())
        .filter((p) => /^\d{5}$/.test(p))
    )
  );
  if (plzs.length === 0) return { syncedNow: false, plzs: [] };

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const staleThresholdMs = staleMinutes * 60_000;
  const stalePlzs: string[] = [];

  for (const p of plzs) {
    const existing = await db
      .select()
      .from(trackedPlzs)
      .where(eq(trackedPlzs.plz, p));

    if (existing.length === 0) {
      await db
        .insert(trackedPlzs)
        .values({ plz: p, lastSyncedAt: null, createdAt: nowIso })
        .onConflictDoNothing();
      stalePlzs.push(p);
    } else {
      const last = existing[0].lastSyncedAt
        ? Date.parse(existing[0].lastSyncedAt)
        : 0;
      if (!last || now - last > staleThresholdMs) {
        stalePlzs.push(p);
      }
    }
  }

  if (stalePlzs.length === 0) {
    return { syncedNow: false, plzs };
  }

  const key = stalePlzs.slice().sort().join(",");
  let promise = inFlightPlzSyncs.get(key);
  if (!promise) {
    promise = runLiveSync(key).finally(() => {
      inFlightPlzSyncs.delete(key);
    });
    inFlightPlzSyncs.set(key, promise);
  }
  await promise;

  return { syncedNow: true, plzs };
}

/**
 * Syncs every PLZ stored in `tracked_plzs` (used by automatic background sync & CLI).
 */
export async function syncAllTrackedPlzs(): Promise<SyncSummary | null> {
  await ensureDbReady();
  const rows = await db.select().from(trackedPlzs);
  const plzs = rows.map((r) => r.plz).filter((p) => /^\d{5}$/.test(p));
  if (plzs.length === 0) {
    return runLiveSync(process.env.DEFAULT_PLZ || "40547,40549");
  }
  return runLiveSync(plzs.join(","));
}
