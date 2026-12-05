import type { Deal, Retailer } from "@/db/schema";

export type AppMode = "all" | "no_app" | "with_app";

export type DealTier = "god" | "great" | "good" | "okay" | "regular";

export interface DealRating {
  tier: DealTier;
  label: string;
  hint: string;
  score: number;
}

export interface DealPricingMetrics {
  regularTotal: number | null;
  regularPerCan: number | null;
  appTotal: number | null;
  appPerCan: number | null;
  effectiveTotal: number | null;
  effectivePerCan: number | null;
  effectivePerCanWithPfand: number | null;
  effectiveTotalWithPfand: number | null;
  effectivePerLiter: number | null;
  pfandTotal: number;
  usesApp: boolean;
  canBuyWithoutApp: boolean;
  hasExtraAppDiscount: boolean;
  appSavingsPerCan: number | null;
  discountPercent: number | null;
  rating: DealRating;
  eligibleForMode: boolean;
}

export interface DealWithRetailer extends Deal {
  retailer: Retailer;
}

export function formatEuro(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return "–";
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function ratePricePerCan(pricePerCanExPfand: number | null): DealRating {
  if (pricePerCanExPfand == null) {
    return { tier: "regular", label: "NORMAL", hint: "Kein Preis", score: 0 };
  }
  if (pricePerCanExPfand <= 0.79) {
    return { tier: "god", label: "TOP DEAL", hint: "≤ 0,79 € / Dose", score: 5 };
  }
  if (pricePerCanExPfand <= 0.88) {
    return { tier: "great", label: "STARK", hint: "≤ 0,88 € / Dose", score: 4 };
  }
  if (pricePerCanExPfand <= 0.99) {
    return { tier: "good", label: "GUT", hint: "≤ 0,99 € / Dose", score: 3 };
  }
  if (pricePerCanExPfand <= 1.19) {
    return { tier: "okay", label: "OKAY", hint: "≤ 1,19 € / Dose", score: 2 };
  }
  return { tier: "regular", label: "NORMAL", hint: "> 1,19 € / Dose", score: 1 };
}

export function computeDealMetrics(
  deal: Pick<
    Deal,
    | "packSize"
    | "canVolumeMl"
    | "regularSalePrice"
    | "appPrice"
    | "uvpPrice"
    | "requiresApp"
    | "appName"
    | "pfandPerCan"
  >,
  options: {
    appMode: AppMode;
    ownedApps?: string[]; // empty = all apps available when mode != no_app
  }
): DealPricingMetrics {
  const pack = Math.max(1, deal.packSize || 1);
  const canLiters = Math.max(0.1, (deal.canVolumeMl || 500) / 1000);
  const pfandPerCan = deal.pfandPerCan ?? 0.25;
  const pfandTotal = round2(pfandPerCan * pack);

  const regularTotal = deal.regularSalePrice ?? null;
  const regularPerCan = regularTotal != null ? round2(regularTotal / pack) : null;

  const appTotal = deal.appPrice ?? null;
  const appPerCan = appTotal != null ? round2(appTotal / pack) : null;

  const canBuyWithoutApp = regularTotal != null && !deal.requiresApp;
  const hasExtraAppDiscount =
    appTotal != null && (regularTotal == null || appTotal < regularTotal);

  const ownedApps = options.ownedApps ?? [];
  const hasThisApp =
    options.appMode !== "no_app" &&
    (ownedApps.length === 0 ||
      (deal.appName != null &&
        ownedApps.some((a) => a.toLowerCase() === deal.appName!.toLowerCase())));

  let effectiveTotal: number | null = null;
  let usesApp = false;
  let eligibleForMode = true;

  if (options.appMode === "no_app") {
    if (canBuyWithoutApp && regularTotal != null) {
      effectiveTotal = regularTotal;
      usesApp = false;
    } else {
      eligibleForMode = false;
    }
  } else if (options.appMode === "with_app") {
    if (appTotal != null && hasThisApp) {
      effectiveTotal = appTotal;
      usesApp = true;
    } else if (regularTotal != null) {
      effectiveTotal = regularTotal;
      usesApp = false;
    } else {
      eligibleForMode = false;
    }
  } else {
    // "all": show best available price based on ownedApps (or overall best if ownedApps is empty)
    if (appTotal != null && hasThisApp && (regularTotal == null || appTotal <= regularTotal)) {
      effectiveTotal = appTotal;
      usesApp = true;
    } else if (regularTotal != null) {
      effectiveTotal = regularTotal;
      usesApp = false;
    } else if (appTotal != null) {
      // App-only deal, user doesn't own the app yet — still show in "all" mode with badge
      effectiveTotal = appTotal;
      usesApp = true;
    } else {
      eligibleForMode = false;
    }
  }

  const effectivePerCan = effectiveTotal != null ? round2(effectiveTotal / pack) : null;
  const effectivePerCanWithPfand =
    effectivePerCan != null ? round2(effectivePerCan + pfandPerCan) : null;
  const effectiveTotalWithPfand =
    effectiveTotal != null ? round2(effectiveTotal + pfandTotal) : null;
  const effectivePerLiter =
    effectivePerCan != null ? round2(effectivePerCan / canLiters) : null;

  const appSavingsPerCan =
    regularPerCan != null && appPerCan != null && appPerCan < regularPerCan
      ? round2(regularPerCan - appPerCan)
      : null;

  const refPrice = deal.uvpPrice ?? round2(1.49 * pack);
  const discountPercent =
    effectiveTotal != null && refPrice > 0 && effectiveTotal < refPrice
      ? Math.round(((refPrice - effectiveTotal) / refPrice) * 100)
      : null;

  return {
    regularTotal,
    regularPerCan,
    appTotal,
    appPerCan,
    effectiveTotal,
    effectivePerCan,
    effectivePerCanWithPfand,
    effectiveTotalWithPfand,
    effectivePerLiter,
    pfandTotal,
    usesApp,
    canBuyWithoutApp,
    hasExtraAppDiscount,
    appSavingsPerCan,
    discountPercent,
    rating: ratePricePerCan(effectivePerCan),
    eligibleForMode,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// Approximate ALDI-Äquator PLZ prefixes (2-digit) for Germany
const ALDI_SOUTH_PREFIXES = new Set([
  "40", "41", "42", "45", "46", "47",
  "50", "51", "52", "53", "54", "55", "56", "57",
  "60", "61", "63", "64", "65", "66", "67", "68", "69",
  "70", "71", "72", "73", "74", "75", "76", "77", "78", "79",
  "80", "81", "82", "83", "84", "85", "86", "87", "88", "89",
  "90", "91", "92", "93", "94", "95", "96", "97",
]);

export function getAldiRegionForPlz(plz: string): "south" | "north" | "unknown" {
  const clean = plz.trim();
  if (!/^\d{5}$/.test(clean)) return "unknown";
  const prefix2 = clean.slice(0, 2);
  return ALDI_SOUTH_PREFIXES.has(prefix2) ? "south" : "north";
}

export function getPlzRegionLabel(plz: string): string {
  const clean = plz.trim();
  if (!clean || clean.toUpperCase() === "DE") return "Deutschlandweit";

  const parts = clean
    .split(/[,\s]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const firstPlz = parts[0] || clean;
  if (!/^\d{5}$/.test(firstPlz)) return `PLZ ${clean}`;

  const first = firstPlz[0];
  const areaMap: Record<string, string> = {
    "0": "Sachsen / Thüringen / Brandenburg",
    "1": "Berlin / Brandenburg / MV",
    "2": "Hamburg / Norddeutschland",
    "3": "Niedersachsen / Hessen-Nord",
    "4": "NRW (Ruhr / Rheinland)",
    "5": "NRW / Rheinland-Pfalz",
    "6": "Hessen / Saarland / Rhein-Main",
    "7": "Baden-Württemberg",
    "8": "Bayern (Süd / München)",
    "9": "Franken / Ostbayern / Thüringen",
  };
  const aldi = getAldiRegionForPlz(firstPlz) === "south" ? "ALDI SÜD" : "ALDI Nord";
  const displayPlz = parts.join(", ");
  return `${displayPlz} · ${areaMap[first] ?? "DE"} (${aldi})`;
}

export function matchesPlzScope(plzScope: string, userPlz?: string | null): boolean {
  if (!userPlz || userPlz.trim() === "" || userPlz.trim().toUpperCase() === "DE") {
    return true;
  }

  const userPlzs = userPlz
    .split(/[,\s]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (userPlzs.length === 0 || userPlzs.some((p) => p.toUpperCase() === "DE")) {
    return true;
  }

  const scope = (plzScope || "DE").trim().toUpperCase();
  if (scope === "DE" || scope === "ALL") return true;

  for (const cleanUser of userPlzs) {
    if (scope === "DE-SOUTH") {
      const r = getAldiRegionForPlz(cleanUser);
      if (r === "south" || r === "unknown") return true;
      continue;
    }
    if (scope === "DE-NORTH") {
      const r = getAldiRegionForPlz(cleanUser);
      if (r === "north" || r === "unknown") return true;
      continue;
    }

    const parts = scope.split(",").map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      if (cleanUser === part) return true;
      if (part.length < 5 && cleanUser.startsWith(part)) return true;
      if (
        /^\d{5}$/.test(part) &&
        /^\d{5}$/.test(cleanUser) &&
        part.slice(0, 2) === cleanUser.slice(0, 2)
      ) {
        return true;
      }
    }
  }
  return false;
}

export function getDaysRemaining(validTo: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(`${validTo}T00:00:00`);
  const diff = end.getTime() - today.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function formatValidityBadge(validFrom: string, validTo: string): {
  text: string;
  urgent: boolean;
  upcoming: boolean;
  expired: boolean;
} {
  const todayStr = new Date().toISOString().slice(0, 10);
  if (validTo < todayStr) {
    return { text: "Abgelaufen", urgent: false, upcoming: false, expired: true };
  }
  if (validFrom > todayStr) {
    const fromFmt = formatShortDeDate(validFrom);
    return { text: `Ab ${fromFmt}`, urgent: false, upcoming: true, expired: false };
  }
  const days = getDaysRemaining(validTo);
  if (days === 0) return { text: "Endet heute!", urgent: true, upcoming: false, expired: false };
  if (days === 1) return { text: "Endet morgen", urgent: true, upcoming: false, expired: false };
  return {
    text: `Bis ${formatShortDeDate(validTo)} (${days}T)`,
    urgent: days <= 2,
    upcoming: false,
    expired: false,
  };
}

export function formatShortDeDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}.${m}.`;
}
