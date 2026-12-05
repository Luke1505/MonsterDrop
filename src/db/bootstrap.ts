import { client, db } from "./index";
import { retailers, flavors, deals, priceHistory } from "./schema";
import { sql } from "drizzle-orm";

export const DEFAULT_RETAILERS = [
  {
    id: "rewe",
    name: "REWE",
    color: "#CC071E",
    appName: "REWE App",
    region: "nationwide",
    websiteUrl: "https://www.rewe.de/angebote/",
  },
  {
    id: "penny",
    name: "PENNY",
    color: "#CD1719",
    appName: "PENNY App",
    region: "nationwide",
    websiteUrl: "https://www.penny.de/angebote",
  },
  {
    id: "lidl",
    name: "Lidl",
    color: "#0050AA",
    appName: "Lidl Plus",
    region: "nationwide",
    websiteUrl: "https://www.lidl.de/c/billiger-montag/a10006065",
  },
  {
    id: "kaufland",
    name: "Kaufland",
    color: "#E10915",
    appName: "Kaufland Card",
    region: "nationwide",
    websiteUrl: "https://filiale.kaufland.de/angebote.html",
  },
  {
    id: "edeka",
    name: "EDEKA",
    color: "#005AA0",
    appName: "EDEKA App",
    region: "nationwide",
    websiteUrl: "https://www.edeka.de/angebote.jsp",
  },
  {
    id: "netto",
    name: "Netto Marken-Discount",
    color: "#E30613",
    appName: "Netto App",
    region: "nationwide",
    websiteUrl: "https://www.netto-online.de/filialangebote",
  },
  {
    id: "aldi-sued",
    name: "ALDI SÜD",
    color: "#003087",
    appName: null,
    region: "south",
    websiteUrl: "https://www.aldi-sued.de/de/angebote.html",
  },
  {
    id: "aldi-nord",
    name: "ALDI Nord",
    color: "#00469B",
    appName: null,
    region: "north",
    websiteUrl: "https://www.aldi-nord.de/angebote.html",
  },
  {
    id: "rossmann",
    name: "ROSSMANN",
    color: "#C40E20",
    appName: "ROSSMANN App",
    region: "nationwide",
    websiteUrl: "https://www.rossmann.de/de/angebote",
  },
  {
    id: "norma",
    name: "NORMA",
    color: "#F39200",
    appName: null,
    region: "nationwide",
    websiteUrl: "https://www.norma-online.de/de/angebote/",
  },
  {
    id: "globus",
    name: "Globus",
    color: "#EA6A0A",
    appName: "Mein Globus App",
    region: "regional",
    websiteUrl: "https://www.globus.de/angebote.php",
  },
  {
    id: "hit",
    name: "HIT",
    color: "#D71920",
    appName: "HIT App",
    region: "regional",
    websiteUrl: "https://www.hit.de/angebote",
  },
  {
    id: "mueller",
    name: "Müller",
    color: "#FF6600",
    appName: "Müller App",
    region: "nationwide",
    websiteUrl: "https://www.mueller.de/angebote/",
  },
  {
    id: "combi",
    name: "Combi",
    color: "#E30613",
    appName: "MOIN CARD",
    region: "north",
    websiteUrl: "https://www.combi.de/angebote",
  },
  {
    id: "trinkgut",
    name: "trinkgut",
    color: "#0066B3",
    appName: null,
    region: "regional",
    websiteUrl: "https://www.trinkgut.de/aktuelle-angebote/",
  },
  {
    id: "getraenke-quelle",
    name: "Getränke Quelle",
    color: "#005596",
    appName: null,
    region: "regional",
    websiteUrl: "https://www.aktionspreis.de/prospekt/getraenke-quelle-angebote",
  },
  {
    id: "getraenke-hoffmann",
    name: "Getränke Hoffmann",
    color: "#E2001A",
    appName: null,
    region: "regional",
    websiteUrl: "https://www.getraenke-hoffmann.de/angebote",
  },
  {
    id: "action",
    name: "Action",
    color: "#0047AB",
    appName: "Action App",
    region: "nationwide",
    websiteUrl: "https://www.action.com/de-de/wochenaktionen/",
  },
  {
    id: "jawoll",
    name: "Jawoll",
    color: "#D6001C",
    appName: null,
    region: "regional",
    websiteUrl: "https://www.jawoll.de/angebote",
  },
  {
    id: "zimmermann",
    name: "Zimmermann",
    color: "#B91C1C",
    appName: null,
    region: "north",
    websiteUrl: "https://www.zimmermann.de/angebote",
  },
  {
    id: "other",
    name: "Anderer Markt",
    color: "#52525B",
    appName: null,
    region: "regional",
    websiteUrl: null,
  },
] as const;

export const DEFAULT_FLAVORS = [
  {
    id: "all-varieties",
    name: "Alle Sorten / Verschiedene",
    line: "All",
    sugarFree: false,
    accentColor: "#95D600",
    keywords: JSON.stringify(["verschiedene sorten", "versch. sorten", "alle sorten", "div. sorten"]),
  },
  {
    id: "original",
    name: "Original Green",
    line: "Original",
    sugarFree: false,
    accentColor: "#95D600",
    keywords: JSON.stringify(["original", "classic", "green", "grün", "energy original"]),
  },
  {
    id: "original-zero",
    name: "Original Zero Sugar",
    line: "Original",
    sugarFree: true,
    accentColor: "#76C800",
    keywords: JSON.stringify(["zero sugar", "ohne zucker", "absolutely zero", "original zero"]),
  },
  {
    id: "ultra-white",
    name: "Ultra White",
    line: "Ultra",
    sugarFree: true,
    accentColor: "#E4E4E7",
    keywords: JSON.stringify(["ultra white", "zero ultra", "ultra weiß", "ultra"]),
  },
  {
    id: "ultra-paradise",
    name: "Ultra Paradise",
    line: "Ultra",
    sugarFree: true,
    accentColor: "#4ADE80",
    keywords: JSON.stringify(["ultra paradise", "paradise", "kiwi"]),
  },
  {
    id: "ultra-fiesta-mango",
    name: "Ultra Fiesta Mango",
    line: "Ultra",
    sugarFree: true,
    accentColor: "#22D3EE",
    keywords: JSON.stringify(["ultra fiesta", "fiesta mango"]),
  },
  {
    id: "ultra-rosa",
    name: "Ultra Rosá",
    line: "Ultra",
    sugarFree: true,
    accentColor: "#F472B6",
    keywords: JSON.stringify(["ultra rosa", "ultra rosá", "rosa"]),
  },
  {
    id: "ultra-peachy-keen",
    name: "Ultra Peachy Keen",
    line: "Ultra",
    sugarFree: true,
    accentColor: "#FB923C",
    keywords: JSON.stringify(["peachy keen", "ultra peach", "pfirsich"]),
  },
  {
    id: "ultra-strawberry-dreams",
    name: "Ultra Strawberry Dreams",
    line: "Ultra",
    sugarFree: true,
    accentColor: "#FDA4AF",
    keywords: JSON.stringify(["strawberry dreams", "strawberry", "erdbeere"]),
  },
  {
    id: "lewis-hamilton-zero",
    name: "Lewis Hamilton Zero",
    line: "Ultra",
    sugarFree: true,
    accentColor: "#A855F7",
    keywords: JSON.stringify(["lewis hamilton", "hamilton", "lh44", "full throttle"]),
  },
  {
    id: "mango-loco",
    name: "Juiced Mango Loco",
    line: "Juiced",
    sugarFree: false,
    accentColor: "#38BDF8",
    keywords: JSON.stringify(["mango loco", "loco"]),
  },
  {
    id: "pipeline-punch",
    name: "Juiced Pipeline Punch",
    line: "Juiced",
    sugarFree: false,
    accentColor: "#F9A8D4",
    keywords: JSON.stringify(["pipeline punch", "pipeline"]),
  },
  {
    id: "pacific-punch",
    name: "Juiced Pacific Punch",
    line: "Juiced",
    sugarFree: false,
    accentColor: "#F87171",
    keywords: JSON.stringify(["pacific punch", "pacific"]),
  },
  {
    id: "monarch",
    name: "Juiced Monarch",
    line: "Juiced",
    sugarFree: false,
    accentColor: "#FBBF24",
    keywords: JSON.stringify(["monarch", "mariposa", "papillon"]),
  },
  {
    id: "aussie-lemonade",
    name: "Juiced Aussie Lemonade",
    line: "Juiced",
    sugarFree: false,
    accentColor: "#FDE047",
    keywords: JSON.stringify(["aussie lemonade", "aussie style", "lemonade"]),
  },
  {
    id: "bad-apple",
    name: "Juiced Bad Apple",
    line: "Juiced",
    sugarFree: false,
    accentColor: "#84CC16",
    keywords: JSON.stringify(["bad apple", "apple", "apfel"]),
  },
  {
    id: "khaotic",
    name: "Juiced Khaotic",
    line: "Juiced",
    sugarFree: false,
    accentColor: "#F97316",
    keywords: JSON.stringify(["khaotic", "tropical orange"]),
  },
  {
    id: "rehab-peach",
    name: "Rehab Peach Tea",
    line: "Rehab",
    sugarFree: false,
    accentColor: "#F59E0B",
    keywords: JSON.stringify(["rehab", "peach tea", "tea + lemonade", "eistee"]),
  },
  {
    id: "nitro-super-dry",
    name: "Nitro Super Dry",
    line: "Nitro",
    sugarFree: false,
    accentColor: "#A3E635",
    keywords: JSON.stringify(["nitro", "super dry", "cosmic peach"]),
  },
  {
    id: "reserve-white-pineapple",
    name: "Reserve White Pineapple",
    line: "Reserve",
    sugarFree: false,
    accentColor: "#FACC15",
    keywords: JSON.stringify(["reserve", "white pineapple", "watermelon", "orange dreamsicle"]),
  },
  {
    id: "java-mean-bean",
    name: "Java Monster",
    line: "Java",
    sugarFree: false,
    accentColor: "#D97706",
    keywords: JSON.stringify(["java", "mean bean", "loca moca", "espresso"]),
  },
] as const;

let initPromise: Promise<void> | null = null;

async function createTables() {
  await client.executeMultiple(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS retailers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      app_name TEXT,
      region TEXT NOT NULL DEFAULT 'nationwide',
      website_url TEXT
    );

    CREATE TABLE IF NOT EXISTS flavors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      line TEXT NOT NULL,
      sugar_free INTEGER NOT NULL DEFAULT 0,
      accent_color TEXT NOT NULL,
      keywords TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      retailer_id TEXT NOT NULL REFERENCES retailers(id),
      title TEXT NOT NULL,
      description TEXT,
      product_line TEXT NOT NULL DEFAULT 'all',
      flavor_slugs TEXT NOT NULL DEFAULT '["all-varieties"]',
      pack_size INTEGER NOT NULL DEFAULT 1,
      can_volume_ml INTEGER NOT NULL DEFAULT 500,
      regular_sale_price REAL,
      app_price REAL,
      uvp_price REAL,
      requires_app INTEGER NOT NULL DEFAULT 0,
      app_name TEXT,
      app_condition TEXT,
      pfand_per_can REAL NOT NULL DEFAULT 0.25,
      plz_scope TEXT NOT NULL DEFAULT 'DE',
      valid_from TEXT NOT NULL,
      valid_to TEXT NOT NULL,
      source TEXT NOT NULL,
      external_id TEXT,
      source_url TEXT,
      image_url TEXT,
      confirmations INTEGER NOT NULL DEFAULT 0,
      reports INTEGER NOT NULL DEFAULT 0,
      submitted_by TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS deals_source_external_idx
      ON deals(source, external_id);

    CREATE TABLE IF NOT EXISTS price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      retailer_id TEXT NOT NULL REFERENCES retailers(id),
      recorded_date TEXT NOT NULL,
      best_no_app_price_per_can REAL,
      best_app_price_per_can REAL,
      source TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      max_price_per_can REAL NOT NULL,
      include_app_deals INTEGER NOT NULL DEFAULT 1,
      allowed_apps TEXT NOT NULL DEFAULT '[]',
      plz TEXT NOT NULL DEFAULT 'DE',
      flavor_filter TEXT NOT NULL DEFAULT 'all',
      channel TEXT NOT NULL,
      target TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_triggered_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_rule_id TEXT NOT NULL REFERENCES alert_rules(id) ON DELETE CASCADE,
      deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      channel TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT,
      sent_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      plz TEXT NOT NULL,
      status TEXT NOT NULL,
      deals_found INTEGER NOT NULL DEFAULT 0,
      deals_upserted INTEGER NOT NULL DEFAULT 0,
      alerts_triggered INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT
    );

    CREATE TABLE IF NOT EXISTS retailer_forecasts (
      retailer_id TEXT PRIMARY KEY REFERENCES retailers(id),
      last_price REAL,
      last_seen_text TEXT,
      next_forecast_text TEXT,
      prospekt_url TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tracked_plzs (
      plz TEXT PRIMARY KEY,
      last_synced_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flavor_sightings (
      id TEXT PRIMARY KEY,
      retailer_id TEXT NOT NULL REFERENCES retailers(id),
      flavor_id TEXT NOT NULL REFERENCES flavors(id),
      plz TEXT NOT NULL,
      branch_hint TEXT,
      confirmations INTEGER NOT NULL DEFAULT 1,
      last_seen_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS nearby_stores_cache (
      plz TEXT PRIMARY KEY,
      center_lat REAL NOT NULL,
      center_lon REAL NOT NULL,
      stores_json TEXT NOT NULL,
      fetched_at TEXT NOT NULL
    );
  `);

  // Non-destructive column migrations for existing SQLite databases
  for (const stmt of [
    "ALTER TABLE alert_rules ADD COLUMN schedule_type TEXT NOT NULL DEFAULT 'instant'",
    "ALTER TABLE alert_rules ADD COLUMN owner_token TEXT NOT NULL DEFAULT 'legacy'",
  ]) {
    try {
      await client.execute(stmt);
    } catch {
      // Column already exists
    }
  }
}

function isoOffsetDays(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export async function seedDemoDealsIfEmpty() {
  const existing = await db
    .select({ count: sql<number>`count(*)` })
    .from(deals);
  if ((existing[0]?.count ?? 0) > 0) return;

  const now = new Date().toISOString();
  const mondayOffset = -((new Date().getDay() + 6) % 7);
  const weekStart = isoOffsetDays(mondayOffset);
  const weekEnd = isoOffsetDays(mondayOffset + 5);
  const nextWeekEnd = isoOffsetDays(mondayOffset + 12);

  const demoDeals = [
    {
      id: "seed-lidl-monster-app",
      retailerId: "lidl",
      title: "Monster Energy Drink 0,5 l",
      description:
        "Verschiedene Sorten, koffeinhaltig, zzgl. 0,25 € Pfand. Normaler Aktionspreis 0,88 € — mit Lidl Plus Coupon nur 0,75 €!",
      productLine: "all",
      flavorSlugs: JSON.stringify([
        "all-varieties",
        "original",
        "ultra-white",
        "mango-loco",
        "pipeline-punch",
        "lewis-hamilton-zero",
      ]),
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: 0.88,
      appPrice: 0.75,
      uvpPrice: 1.49,
      requiresApp: false,
      appName: "Lidl Plus",
      appCondition: "Mit Lidl Plus App-Coupon (max. 12 Dosen)",
      pfandPerCan: 0.25,
      plzScope: "DE",
      validFrom: weekStart,
      validTo: weekEnd,
      source: "seed",
      externalId: "seed-lidl-1",
      sourceUrl: "https://www.lidl.de/c/billiger-montag/a10006065",
      imageUrl: null,
      confirmations: 19,
      reports: 0,
      submittedBy: "Demo-Daten (Live-Sync starten)",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-rewe-monster-both",
      retailerId: "rewe",
      title: "Monster Energy versch. Sorten 0,5 l Dose",
      description:
        "Alle gängigen Sorten inkl. Ultra & Juiced. Im Prospekt 0,99 €, mit REWE App Bonus-Coupon 0,79 €.",
      productLine: "all",
      flavorSlugs: JSON.stringify([
        "all-varieties",
        "original",
        "ultra-white",
        "ultra-paradise",
        "mango-loco",
        "aussie-lemonade",
        "ultra-peachy-keen",
      ]),
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: 0.99,
      appPrice: 0.79,
      uvpPrice: 1.59,
      requiresApp: false,
      appName: "REWE App",
      appCondition: "REWE App Coupon vor dem Scannen aktivieren",
      pfandPerCan: 0.25,
      plzScope: "DE",
      validFrom: weekStart,
      validTo: weekEnd,
      source: "seed",
      externalId: "seed-rewe-1",
      sourceUrl: "https://www.rewe.de/angebote/",
      imageUrl: null,
      confirmations: 14,
      reports: 0,
      submittedBy: "Demo-Daten (Live-Sync starten)",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-penny-app-only",
      retailerId: "penny",
      title: "Monster Energy Drink 0,5 l — PENNY App Knüller",
      description:
        "Nur mit der PENNY App reduziert! Gilt für Original, Ultra White, Mango Loco & Rehab Peach.",
      productLine: "all",
      flavorSlugs: JSON.stringify([
        "original",
        "ultra-white",
        "mango-loco",
        "rehab-peach",
      ]),
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: null,
      appPrice: 0.77,
      uvpPrice: 1.49,
      requiresApp: true,
      appName: "PENNY App",
      appCondition: "Exklusiv mit PENNY App an der Kasse",
      pfandPerCan: 0.25,
      plzScope: "DE",
      validFrom: weekStart,
      validTo: weekEnd,
      source: "seed",
      externalId: "seed-penny-1",
      sourceUrl: "https://www.penny.de/angebote",
      imageUrl: null,
      confirmations: 11,
      reports: 0,
      submittedBy: "Demo-Daten (Live-Sync starten)",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-kaufland-no-app",
      retailerId: "kaufland",
      title: "Monster Energy 0,5 l — Ohne App!",
      description:
        "Große Sortenvielfalt inkl. Ultra Rosa, Monarch, Bad Apple und Nitro Super Dry. Kein App-Zwang!",
      productLine: "all",
      flavorSlugs: JSON.stringify([
        "all-varieties",
        "ultra-rosa",
        "monarch",
        "bad-apple",
        "nitro-super-dry",
        "ultra-strawberry-dreams",
      ]),
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: 0.85,
      appPrice: null,
      uvpPrice: 1.49,
      requiresApp: false,
      appName: null,
      appCondition: null,
      pfandPerCan: 0.25,
      plzScope: "DE",
      validFrom: isoOffsetDays(mondayOffset + 3),
      validTo: nextWeekEnd,
      source: "seed",
      externalId: "seed-kaufland-1",
      sourceUrl: "https://filiale.kaufland.de/angebote.html",
      imageUrl: null,
      confirmations: 23,
      reports: 0,
      submittedBy: "Demo-Daten (Live-Sync starten)",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-edeka-regional",
      retailerId: "edeka",
      title: "Monster Energy 4er-Pack (4 × 0,5 l)",
      description:
        "4er Vorratspack Original oder Ultra White. Mit EDEKA App 3,19 € (0,80 €/Dose), sonst 3,59 € (0,90 €/Dose).",
      productLine: "ultra",
      flavorSlugs: JSON.stringify(["original", "ultra-white"]),
      packSize: 4,
      canVolumeMl: 500,
      regularSalePrice: 3.59,
      appPrice: 3.19,
      uvpPrice: 5.96,
      requiresApp: false,
      appName: "EDEKA App",
      appCondition: "In teilnehmenden EDEKA Märkten mit EDEKA App",
      pfandPerCan: 0.25,
      plzScope: "10,12,13,14,20,22,80,81",
      validFrom: weekStart,
      validTo: weekEnd,
      source: "seed",
      externalId: "seed-edeka-1",
      sourceUrl: "https://www.edeka.de/angebote.jsp",
      imageUrl: null,
      confirmations: 7,
      reports: 0,
      submittedBy: "Demo-Daten (Live-Sync starten)",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-netto-no-app",
      retailerId: "netto",
      title: "Monster Energy Drink versch. Sorten 0,5 l",
      description:
        "Wochenangebot ohne App für 0,88 €. Mit Netto App noch 5% Extra-Rabatt in ausgewählten Filialen.",
      productLine: "all",
      flavorSlugs: JSON.stringify([
        "all-varieties",
        "original",
        "ultra-white",
        "mango-loco",
        "pacific-punch",
      ]),
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: 0.88,
      appPrice: 0.84,
      uvpPrice: 1.49,
      requiresApp: false,
      appName: "Netto App",
      appCondition: "Netto App Coupon aktivieren",
      pfandPerCan: 0.25,
      plzScope: "DE",
      validFrom: weekStart,
      validTo: weekEnd,
      source: "seed",
      externalId: "seed-netto-1",
      sourceUrl: "https://www.netto-online.de/filialangebote",
      imageUrl: null,
      confirmations: 9,
      reports: 0,
      submittedBy: "Demo-Daten (Live-Sync starten)",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-aldi-sued",
      retailerId: "aldi-sued",
      title: "Monster Energy Ultra & Juiced 0,5 l",
      description:
        "Aktionsware bei ALDI SÜD — komplett ohne App oder Kundenkarte!",
      productLine: "juiced",
      flavorSlugs: JSON.stringify([
        "ultra-white",
        "mango-loco",
        "pipeline-punch",
        "ultra-fiesta-mango",
      ]),
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: 0.88,
      appPrice: null,
      uvpPrice: 1.49,
      requiresApp: false,
      appName: null,
      appCondition: null,
      pfandPerCan: 0.25,
      plzScope: "DE-SOUTH",
      validFrom: weekStart,
      validTo: weekEnd,
      source: "seed",
      externalId: "seed-aldi-sued-1",
      sourceUrl: "https://www.aldi-sued.de/de/angebote.html",
      imageUrl: null,
      confirmations: 12,
      reports: 0,
      submittedBy: "Demo-Daten (Live-Sync starten)",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-rossmann-app",
      retailerId: "rossmann",
      title: "Monster Energy 0,5 l + 10% ROSSMANN App Coupon",
      description:
        "Angebotspreis 0,99 € — kombinierbar mit dem 10% Coupon in der ROSSMANN App für effektiv 0,89 €.",
      productLine: "all",
      flavorSlugs: JSON.stringify([
        "original",
        "ultra-white",
        "ultra-rosa",
        "mango-loco",
      ]),
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: 0.99,
      appPrice: 0.89,
      uvpPrice: 1.59,
      requiresApp: false,
      appName: "ROSSMANN App",
      appCondition: "10% App-Coupon auf den gesamten Einkauf anwendbar",
      pfandPerCan: 0.25,
      plzScope: "DE",
      validFrom: weekStart,
      validTo: weekEnd,
      source: "seed",
      externalId: "seed-rossmann-1",
      sourceUrl: "https://www.rossmann.de/de/angebote",
      imageUrl: null,
      confirmations: 6,
      reports: 0,
      submittedBy: "Demo-Daten (Live-Sync starten)",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const deal of demoDeals) {
    await db.insert(deals).values(deal).onConflictDoNothing();
  }

  // Seed 6 weeks of historical price points for the sparkline / best-price trend
  const histRows = [
    { retailerId: "lidl", daysAgo: 35, noApp: 0.88, app: 0.77 },
    { retailerId: "rewe", daysAgo: 28, noApp: 0.99, app: 0.85 },
    { retailerId: "kaufland", daysAgo: 21, noApp: 0.85, app: 0.79 },
    { retailerId: "penny", daysAgo: 14, noApp: 0.95, app: 0.77 },
    { retailerId: "netto", daysAgo: 7, noApp: 0.88, app: 0.84 },
    { retailerId: "lidl", daysAgo: 0, noApp: 0.88, app: 0.75 },
  ];

  for (const h of histRows) {
    await db.insert(priceHistory).values({
      retailerId: h.retailerId,
      recordedDate: isoOffsetDays(-h.daysAgo),
      bestNoAppPricePerCan: h.noApp,
      bestAppPricePerCan: h.app,
      source: "seed",
    });
  }
}

export async function ensureDbReady() {
  if (!initPromise) {
    initPromise = (async () => {
      await createTables();

      for (const r of DEFAULT_RETAILERS) {
        await db.insert(retailers).values(r).onConflictDoNothing();
      }
      for (const f of DEFAULT_FLAVORS) {
        await db.insert(flavors).values(f).onConflictDoNothing();
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
