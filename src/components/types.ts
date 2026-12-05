import type { DealPricingMetrics } from "@/lib/pricing";

export interface RetailerDTO {
  id: string;
  name: string;
  color: string;
  appName: string | null;
  region: string;
  websiteUrl: string | null;
}

export interface FlavorDTO {
  id: string;
  name: string;
  line: string;
  sugarFree: boolean;
  accentColor: string;
  keywords: string[];
}

export interface EnrichedDealDTO {
  id: string;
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
  source: string;
  sourceUrl: string | null;
  imageUrl: string | null;
  confirmations: number;
  reports: number;
  submittedBy: string | null;
  createdAt: string;
  updatedAt: string;
  retailer: RetailerDTO;
  metrics: DealPricingMetrics;
}

export interface RetailerForecastDTO {
  retailerId: string;
  lastPrice: number | null;
  lastSeenText: string | null;
  nextForecastText: string | null;
  prospektUrl: string | null;
  updatedAt: string;
  retailer: RetailerDTO;
}

export interface SyncRunDTO {
  id: number;
  provider: string;
  plz: string;
  status: string;
  dealsFound: number;
  dealsUpserted: number;
  alertsTriggered: number;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface BrowserAlertDTO {
  id: number;
  alertRuleId: string;
  dealId: string;
  channel: string;
  status: string;
  message: string | null;
  sentAt: string;
}

export interface PriceHistoryPointDTO {
  id: number;
  retailerId: string;
  recordedDate: string;
  bestNoAppPricePerCan: number | null;
  bestAppPricePerCan: number | null;
  source: string;
}

export interface DealsApiResponse {
  deals: EnrichedDealDTO[];
  forecasts: RetailerForecastDTO[];
  priceHistory: PriceHistoryPointDTO[];
  stats: {
    totalDeals: number;
    todayDealsCount: number;
    upcomingDealsCount: number;
    bestNoAppPerCan: number | null;
    bestAppPerCan: number | null;
    appOnlyCount: number;
    noAppCount: number;
  };
  retailers: RetailerDTO[];
  flavors: FlavorDTO[];
  recentSyncs: SyncRunDTO[];
  pendingBrowserAlerts: BrowserAlertDTO[];
}

export interface AlertRuleDTO {
  id: string;
  name: string;
  maxPricePerCan: number;
  includeAppDeals: boolean;
  allowedApps: string[];
  plz: string;
  flavorFilter: string;
  scheduleType: "instant" | "sunday_digest";
  channel: "discord" | "telegram" | "email" | "browser";
  target: string;
  enabled: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface AlertDeliveryDTO {
  id: number;
  alertRuleId: string;
  dealId: string;
  channel: string;
  status: string;
  message: string | null;
  sentAt: string;
}
