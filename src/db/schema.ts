import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const retailers = sqliteTable("retailers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull(),
  appName: text("app_name"),
  region: text("region").notNull().default("nationwide"), // nationwide | north | south | regional
  websiteUrl: text("website_url"),
});

export const flavors = sqliteTable("flavors", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  line: text("line").notNull(), // All | Original | Ultra | Juiced | Rehab | Nitro | Reserve | Java
  sugarFree: integer("sugar_free", { mode: "boolean" }).notNull().default(false),
  accentColor: text("accent_color").notNull(),
  keywords: text("keywords").notNull(), // JSON string[]
});

export const deals = sqliteTable(
  "deals",
  {
    id: text("id").primaryKey(),
    retailerId: text("retailer_id")
      .notNull()
      .references(() => retailers.id),
    title: text("title").notNull(),
    description: text("description"),
    productLine: text("product_line").notNull().default("all"),
    flavorSlugs: text("flavor_slugs").notNull().default('["all-varieties"]'),
    packSize: integer("pack_size").notNull().default(1),
    canVolumeMl: integer("can_volume_ml").notNull().default(500),
    regularSalePrice: real("regular_sale_price"),
    appPrice: real("app_price"),
    uvpPrice: real("uvp_price"),
    requiresApp: integer("requires_app", { mode: "boolean" }).notNull().default(false),
    appName: text("app_name"),
    appCondition: text("app_condition"),
    pfandPerCan: real("pfand_per_can").notNull().default(0.25),
    plzScope: text("plz_scope").notNull().default("DE"),
    validFrom: text("valid_from").notNull(),
    validTo: text("valid_to").notNull(),
    source: text("source").notNull(), // marktguru | aktionspreis | community | seed
    externalId: text("external_id"),
    sourceUrl: text("source_url"),
    imageUrl: text("image_url"),
    confirmations: integer("confirmations").notNull().default(0),
    reports: integer("reports").notNull().default(0),
    submittedBy: text("submitted_by"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("deals_source_external_idx").on(table.source, table.externalId),
  ]
);

export const priceHistory = sqliteTable("price_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  retailerId: text("retailer_id")
    .notNull()
    .references(() => retailers.id),
  recordedDate: text("recorded_date").notNull(),
  bestNoAppPricePerCan: real("best_no_app_price_per_can"),
  bestAppPricePerCan: real("best_app_price_per_can"),
  source: text("source").notNull(),
});

export const alertRules = sqliteTable("alert_rules", {
  id: text("id").primaryKey(),
  ownerToken: text("owner_token").notNull().default("legacy"),
  name: text("name").notNull(),
  maxPricePerCan: real("max_price_per_can").notNull(),
  includeAppDeals: integer("include_app_deals", { mode: "boolean" })
    .notNull()
    .default(true),
  allowedApps: text("allowed_apps").notNull().default("[]"), // JSON string[]
  plz: text("plz").notNull().default("DE"),
  flavorFilter: text("flavor_filter").notNull().default("all"),
  scheduleType: text("schedule_type").notNull().default("instant"), // instant | sunday_digest
  channel: text("channel").notNull(), // discord | telegram | email | browser
  target: text("target").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  lastTriggeredAt: text("last_triggered_at"),
  createdAt: text("created_at").notNull(),
});

export const alertDeliveries = sqliteTable("alert_deliveries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  alertRuleId: text("alert_rule_id")
    .notNull()
    .references(() => alertRules.id, { onDelete: "cascade" }),
  dealId: text("deal_id")
    .notNull()
    .references(() => deals.id, { onDelete: "cascade" }),
  channel: text("channel").notNull(),
  status: text("status").notNull(), // sent | failed | browser_pending
  message: text("message"),
  sentAt: text("sent_at").notNull(),
});

export const syncRuns = sqliteTable("sync_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  provider: text("provider").notNull(),
  plz: text("plz").notNull(),
  status: text("status").notNull(), // success | partial | error
  dealsFound: integer("deals_found").notNull().default(0),
  dealsUpserted: integer("deals_upserted").notNull().default(0),
  alertsTriggered: integer("alerts_triggered").notNull().default(0),
  errorMessage: text("error_message"),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
});

export const retailerForecasts = sqliteTable("retailer_forecasts", {
  retailerId: text("retailer_id")
    .primaryKey()
    .references(() => retailers.id),
  lastPrice: real("last_price"),
  lastSeenText: text("last_seen_text"),
  nextForecastText: text("next_forecast_text"),
  prospektUrl: text("prospekt_url"),
  updatedAt: text("updated_at").notNull(),
});

export const trackedPlzs = sqliteTable("tracked_plzs", {
  plz: text("plz").primaryKey(),
  lastSyncedAt: text("last_synced_at"),
  createdAt: text("created_at").notNull(),
});

export const flavorSightings = sqliteTable("flavor_sightings", {
  id: text("id").primaryKey(),
  retailerId: text("retailer_id")
    .notNull()
    .references(() => retailers.id),
  flavorId: text("flavor_id")
    .notNull()
    .references(() => flavors.id),
  plz: text("plz").notNull(),
  branchHint: text("branch_hint"),
  confirmations: integer("confirmations").notNull().default(1),
  lastSeenAt: text("last_seen_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const nearbyStoresCache = sqliteTable("nearby_stores_cache", {
  plz: text("plz").primaryKey(),
  centerLat: real("center_lat").notNull(),
  centerLon: real("center_lon").notNull(),
  storesJson: text("stores_json").notNull(),
  fetchedAt: text("fetched_at").notNull(),
});

export type Retailer = typeof retailers.$inferSelect;
export type Flavor = typeof flavors.$inferSelect;
export type Deal = typeof deals.$inferSelect;
export type AlertRule = typeof alertRules.$inferSelect;
export type SyncRun = typeof syncRuns.$inferSelect;
export type RetailerForecast = typeof retailerForecasts.$inferSelect;
export type TrackedPlz = typeof trackedPlzs.$inferSelect;
export type FlavorSighting = typeof flavorSightings.$inferSelect;
