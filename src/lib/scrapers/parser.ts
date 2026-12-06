import { DEFAULT_FLAVORS, DEFAULT_RETAILERS } from "@/db/bootstrap";

export interface ScrapedDeal {
  externalId: string;
  source: "marktguru" | "aktionspreis" | "kaufda";
  retailerId: string;
  title: string;
  description: string | null;
  productLine: string;
  flavorSlugs: string[];
  packSize: number;
  canVolumeMl: number;
  regularSalePrice: number | null;
  appPrice: number | null;
  uvpPrice: number | null;
  requiresApp: boolean;
  appName: string | null;
  appCondition: string | null;
  pfandPerCan: number;
  plzScope: string;
  validFrom: string;
  validTo: string;
  sourceUrl: string | null;
  imageUrl: string | null;
}

const EXCLUDED_KEYWORDS = [
  "monster hunter",
  "monster high",
  "monster jam",
  "monster truck",
  "monstertruck",
  "cookie",
  "keks",
  "chips",
  "snack",
  "fruchtgummi",
  "socken",
  "spielzeug",
  "plüsch",
  "lego",
  "buch",
  "dvd",
  "blu-ray",
  "kleine monster",
  "monster ag",
  "müsli",
  "joghurt",
  "katzenfutter",
  "hundefutter",
  "t-shirt",
  "hoodie",
];

export function isMonsterEnergyProduct(title: string, description = ""): boolean {
  const combined = `${title} ${description}`.toLowerCase();
  if (!combined.includes("monster")) return false;
  if (EXCLUDED_KEYWORDS.some((kw) => combined.includes(kw))) return false;

  const positiveSignals = [
    "energy",
    "energydrink",
    "energy-drink",
    "0,5 l",
    "0.5 l",
    "0,5l",
    "0.5l",
    "500 ml",
    "500ml",
    "355 ml",
    "dose",
    "pfand",
    "taurin",
    "koffein",
    "ultra",
    "juiced",
    "mango loco",
    "rehab",
    "pipeline",
    "nitro",
  ];
  return positiveSignals.some((sig) => combined.includes(sig));
}

export const MIN_PLAUSIBLE_PRICE_PER_CAN = 0.45;

export function detectRetailerId(rawName: string, contextText = ""): string {
  const n = rawName.toLowerCase().trim();
  if (
    n.includes("rewe") ||
    n.includes("nahkauf") ||
    n.includes("kaufpark") ||
    n.includes("akzenta")
  ) {
    return "rewe";
  }
  if (n.includes("penny")) return "penny";
  if (n.includes("lidl")) return "lidl";
  if (n.includes("kaufland")) return "kaufland";
  if (
    n.includes("edeka") ||
    n.includes("e-center") ||
    n.includes("ecenter") ||
    n.includes("marktkauf") ||
    n.includes("np-markt") ||
    n.includes("np markt") ||
    n.includes("nah & gut") ||
    n.includes("nah und gut") ||
    n.includes("diska")
  ) {
    return "edeka";
  }
  if (n.includes("netto")) return "netto";
  if (n.includes("aldi süd") || n.includes("aldi sued")) return "aldi-sued";
  if (n.includes("aldi nord")) return "aldi-nord";
  if (n.includes("aldi")) return "aldi-sued";
  if (n.includes("rossmann")) return "rossmann";
  if (n.includes("norma")) return "norma";
  if (n.includes("globus")) return "globus";
  if (n.includes("hit")) return "hit";
  if (n.includes("müller") || n.includes("mueller")) return "mueller";
  if (n.includes("combi")) return "combi";
  if (n.includes("trinkgut")) return "trinkgut";
  if (n.includes("getraenke quelle") || n.includes("getränke quelle")) return "getraenke-quelle";
  if (n.includes("getraenke hoffmann") || n.includes("getränke hoffmann")) return "getraenke-hoffmann";
  if (n === "action" || n.includes("action ")) return "action";
  if (n.includes("jawoll")) return "jawoll";
  if (n.includes("zimmermann")) return "zimmermann";

  // Fallback: infer chain if a partner market uses a chain-specific loyalty program
  if (contextText) {
    const ctx = contextText.toLowerCase();
    if (/rewe\s*(app|bonus)/i.test(ctx)) return "rewe";
    if (/penny\s*app/i.test(ctx)) return "penny";
    if (/lidl\s*plus/i.test(ctx)) return "lidl";
    if (/kaufland\s*card|k-card/i.test(ctx)) return "kaufland";
    if (/edeka\s*app/i.test(ctx)) return "edeka";
    if (/netto\s*app/i.test(ctx)) return "netto";
  }

  return "other";
}

export function getDefaultAppNameForRetailer(retailerId: string): string | null {
  const found = DEFAULT_RETAILERS.find((r) => r.id === retailerId);
  return found?.appName ?? null;
}

const APP_PATTERNS: Array<{ regex: RegExp; appName?: string }> = [
  { regex: /lidl\s*plus/i, appName: "Lidl Plus" },
  { regex: /rewe\s*(app|bonus)/i, appName: "REWE App" },
  { regex: /penny\s*app/i, appName: "PENNY App" },
  { regex: /kaufland\s*card|k-card/i, appName: "Kaufland Card" },
  { regex: /edeka\s*app/i, appName: "EDEKA App" },
  { regex: /netto\s*app/i, appName: "Netto App" },
  { regex: /rossmann\s*app/i, appName: "ROSSMANN App" },
  { regex: /mein\s*globus/i, appName: "Mein Globus App" },
  { regex: /hit\s*app/i, appName: "HIT App" },
  { regex: /müller\s*app/i, appName: "Müller App" },
  { regex: /deutschlandcard/i, appName: "DeutschlandCard" },
  { regex: /payback/i, appName: "PAYBACK" },
  { regex: /nur\s+mit\s+app|mit\s+app|app[\s-]?preis|app[\s-]?coupon|kundenkarte|vorteilskarte|bonus[\s-]?app/i },
];

const BONUS_OR_DISCOUNT_KEYWORDS =
  /(?:rewe\s*)?(?:bonus(?:-?guthaben)?|guthaben|cashback|rabatt|sofortrabatt|sparen|ersparnis|günstiger|abzug|weniger|zurück)/i;

export function detectAppPricing(
  text: string,
  retailerId: string,
  primaryPrice: number,
  apiRequiresLoyalty = false,
  packSize = 1
): {
  regularSalePrice: number | null;
  appPrice: number | null;
  requiresApp: boolean;
  appName: string | null;
  appCondition: string | null;
} {
  const minPlausiblePrice = MIN_PLAUSIBLE_PRICE_PER_CAN * Math.max(1, packSize);
  let detectedAppName: string | null = null;
  let matchedAppText = apiRequiresLoyalty;

  for (const p of APP_PATTERNS) {
    if (p.regex.test(text)) {
      matchedAppText = true;
      if (p.appName) {
        detectedAppName = p.appName;
        break;
      }
    }
  }

  if (matchedAppText && !detectedAppName) {
    detectedAppName = getDefaultAppNameForRetailer(retailerId) ?? "Händler-App";
  }

  // 1. Detect cashback / bonus / discount amounts BEFORE direct app prices, e.g.:
  //    "HINWEIS: MIT APP 0,10 € REWE BONUS" or "0,10 € Bonus-Guthaben mit REWE App"
  //    These are subtracted from primaryPrice, NEVER used as the absolute price!
  const bonusMatch =
    text.match(
      /mit\s+(?:der\s+)?(?:app|lidl\s*plus|rewe\s*(?:app|bonus)|penny\s*app|kaufland\s*card|edeka\s*app|netto\s*app|coupon)[^\d]{0,16}(\d+[.,]\d{2})\s*€?\s*(?:rewe\s*)?(?:bonus(?:-?guthaben)?|guthaben|cashback|rabatt|sofortrabatt|sparen|ersparnis|günstiger|abzug|weniger|zurück)/i
    ) ||
    (matchedAppText
      ? text.match(
          /(\d+[.,]\d{2})\s*€?\s*(?:rewe\s*)?(?:bonus(?:-?guthaben)?|guthaben|cashback|rabatt|sofortrabatt|sparen|ersparnis|günstiger|abzug|weniger|zurück)/i
        )
      : null);

  if (bonusMatch && !apiRequiresLoyalty) {
    const bonusAmount = parseDePrice(bonusMatch[1]);
    if (bonusAmount && bonusAmount > 0 && bonusAmount < primaryPrice) {
      const effectiveApp = Math.round((primaryPrice - bonusAmount) * 100) / 100;
      if (effectiveApp >= minPlausiblePrice) {
        const isReweBonus = /rewe\s*bonus/i.test(text) || retailerId === "rewe";
        const bonusLabel = isReweBonus ? "REWE Bonus" : "App-Bonus";
        const bonusStr = bonusAmount.toFixed(2).replace(".", ",");
        const effStr = effectiveApp.toFixed(2).replace(".", ",");
        return {
          regularSalePrice: primaryPrice,
          appPrice: effectiveApp,
          requiresApp: false,
          appName: detectedAppName ?? getDefaultAppNameForRetailer(retailerId) ?? "Händler-App",
          appCondition: `${bonusStr} € ${bonusLabel} (effektiv ${effStr} €)`,
        };
      }
    }
    // Bonus mention couldn't be converted cleanly -> keep safe regular sale price
    return {
      regularSalePrice: primaryPrice,
      appPrice: null,
      requiresApp: false,
      appName: null,
      appCondition: null,
    };
  }

  // 2. Try to detect dual prices inside text, e.g. "ohne App 0,99 €" or "mit App 0,79 €"
  const ohneAppMatch = text.match(
    /ohne\s+(?:app|karte|lidl\s*plus|kaufland\s*card)[^\d]{0,16}(\d+[.,]\d{2})(?!\s*€?\s*pfand)/i
  );
  const mitAppMatch = text.match(
    /mit\s+(?:der\s+)?(?:app|lidl\s*plus|rewe\s*app|penny\s*app|kaufland\s*card|edeka\s*app|netto\s*app|coupon)[^\d]{0,18}(\d+[.,]\d{2})(?!\s*€?\s*pfand)/i
  );

  // Guard: if text right after mitAppMatch is a bonus/cashback/discount word, don't treat it as an absolute price
  const mitAppAfter =
    mitAppMatch && mitAppMatch.index != null
      ? text.slice(
          mitAppMatch.index + mitAppMatch[0].length,
          mitAppMatch.index + mitAppMatch[0].length + 28
        )
      : "";
  const mitAppIsDiscount = BONUS_OR_DISCOUNT_KEYWORDS.test(mitAppAfter);

  if (ohneAppMatch && mitAppMatch && !mitAppIsDiscount) {
    const reg = parseDePrice(ohneAppMatch[1]);
    const app = parseDePrice(mitAppMatch[1]);
    if (reg && app && reg >= minPlausiblePrice && app >= minPlausiblePrice) {
      return {
        regularSalePrice: reg,
        appPrice: app,
        requiresApp: false,
        appName: detectedAppName ?? getDefaultAppNameForRetailer(retailerId) ?? "Händler-App",
        appCondition: `Mit ${detectedAppName ?? "App"} ${app.toFixed(2).replace(".", ",")} €`,
      };
    }
  }

  if (ohneAppMatch && matchedAppText) {
    const reg = parseDePrice(ohneAppMatch[1]);
    if (reg && reg > primaryPrice && primaryPrice >= minPlausiblePrice) {
      return {
        regularSalePrice: reg,
        appPrice: primaryPrice,
        requiresApp: false,
        appName: detectedAppName,
        appCondition: detectedAppName ? `Mit ${detectedAppName}` : "Mit Händler-App",
      };
    }
  }

  if (mitAppMatch && !mitAppIsDiscount && !apiRequiresLoyalty) {
    const app = parseDePrice(mitAppMatch[1]);
    if (app && app < primaryPrice && app >= minPlausiblePrice) {
      return {
        regularSalePrice: primaryPrice,
        appPrice: app,
        requiresApp: false,
        appName: detectedAppName,
        appCondition: detectedAppName ? `Mit ${detectedAppName}` : "Mit Händler-App",
      };
    }
  }

  if (matchedAppText) {
    return {
      regularSalePrice: null,
      appPrice: primaryPrice,
      requiresApp: true,
      appName: detectedAppName,
      appCondition: detectedAppName ? `Nur mit ${detectedAppName}` : "Nur mit Händler-App",
    };
  }

  return {
    regularSalePrice: primaryPrice,
    appPrice: null,
    requiresApp: false,
    appName: null,
    appCondition: null,
  };
}

export function detectPackAndVolume(text: string): { packSize: number; canVolumeMl: number } {
  const lower = text.toLowerCase();

  // e.g. "4 x 0,5 l" or "12x500ml"
  const multiMatch = lower.match(/(\d{1,2})\s*[x×]\s*(0[.,]\d+|500|355|250)\s*(l|liter|ml)/i);
  if (multiMatch) {
    const packSize = Math.max(1, parseInt(multiMatch[1], 10));
    const rawVol = parseFloat(multiMatch[2].replace(",", "."));
    const unit = multiMatch[3];
    const canVolumeMl = unit.startsWith("l") ? Math.round(rawVol * 1000) : Math.round(rawVol);
    return { packSize, canVolumeMl };
  }

  // e.g. "4er-Pack" or "4er Pack"
  const packWord = lower.match(/(\d{1,2})\s*(?:er[\s-]?pack|er[\s-]?tray|dosen)/i);
  const packSize = packWord ? Math.max(1, parseInt(packWord[1], 10)) : 1;

  let canVolumeMl = 500;
  if (/553\s*ml|0[.,]553\s*l/i.test(lower)) canVolumeMl = 553;
  else if (/355\s*ml|0[.,]355\s*l/i.test(lower)) canVolumeMl = 355;
  else if (/250\s*ml|0[.,]25\s*l/i.test(lower)) canVolumeMl = 250;

  return { packSize, canVolumeMl };
}

export function detectFlavorsAndLine(text: string): {
  flavorSlugs: string[];
  productLine: string;
} {
  const lower = text.toLowerCase();
  const matched: string[] = [];

  for (const flavor of DEFAULT_FLAVORS) {
    if (flavor.id === "all-varieties") continue;
    const kws: string[] = JSON.parse(flavor.keywords);
    if (kws.some((kw) => lower.includes(kw.toLowerCase()))) {
      matched.push(flavor.id);
    }
  }

  const isAssorted =
    /versch\.?\s*sorten|verschiedene\s*sorten|alle\s*sorten|div\.?\s*sorten|jeder\s*sorte/i.test(
      lower
    );

  if (isAssorted || matched.length === 0) {
    const unique = Array.from(new Set(["all-varieties", ...matched]));
    return { flavorSlugs: unique, productLine: "all" };
  }

  const firstFlavor = DEFAULT_FLAVORS.find((f) => f.id === matched[0]);
  return {
    flavorSlugs: Array.from(new Set(matched)),
    productLine: firstFlavor ? firstFlavor.line.toLowerCase() : "all",
  };
}

export function parseDePrice(raw: string | number | null | undefined): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : null;
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d.,]/g, "").replace(",", ".");
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : null;
}

export function toBerlinIsoDate(input?: string | null, fallbackOffsetDays = 0): string {
  if (input && /T\d{2}:\d{2}/.test(input)) {
    const dt = new Date(input);
    if (!Number.isNaN(dt.getTime())) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(dt);
      const y = parts.find((p) => p.type === "year")?.value;
      const m = parts.find((p) => p.type === "month")?.value;
      const d = parts.find((p) => p.type === "day")?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    }
  }
  return toIsoDate(input, fallbackOffsetDays);
}

export function toIsoDate(input?: string | null, fallbackOffsetDays = 0): string {
  if (input) {
    // ISO YYYY-MM-DD...
    const isoMatch = input.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    // German DD.MM.YYYY or DD.MM.YY or DD.MM.
    const deMatch = input.match(/(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?!\d)/);
    if (deMatch) {
      const day = deMatch[1].padStart(2, "0");
      const month = deMatch[2].padStart(2, "0");
      const year = deMatch[3]
        ? deMatch[3].length === 2
          ? `20${deMatch[3]}`
          : deMatch[3]
        : String(new Date().getFullYear());
      return `${year}-${month}-${day}`;
    }
  }
  const d = new Date();
  d.setDate(d.getDate() + fallbackOffsetDays);
  return d.toISOString().slice(0, 10);
}
