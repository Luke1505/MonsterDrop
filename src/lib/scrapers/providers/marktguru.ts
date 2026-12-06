import {
  MIN_PLAUSIBLE_PRICE_PER_CAN,
  detectAppPricing,
  detectFlavorsAndLine,
  detectPackAndVolume,
  detectRetailerId,
  isMonsterEnergyProduct,
  parseDePrice,
  toBerlinIsoDate,
  type ScrapedDeal,
} from "../parser";

// Known public web client headers used by marktguru.de (overridable via env vars)
const DEFAULT_API_KEY =
  process.env.MARKTGURU_API_KEY || "8Kk+pmbf7TgJ9nVj2cXeA7P5zBGv8iuutVVMRfOfvNE=";
const DEFAULT_CLIENT_KEY =
  process.env.MARKTGURU_CLIENT_KEY || "WU/RH+PMGDi+gkZer3WbMelt6zcYHSTytNB7VpTia90=";

interface MarktguruResult {
  id: number | string;
  price?: number;
  oldPrice?: number;
  referencePrice?: number;
  description?: string;
  requiresLoyalityMembership?: boolean;
  requiresLoyaltyMembership?: boolean;
  validityDates?: Array<{ from?: string; to?: string }>;
  advertisers?: Array<{ id?: string | number; name?: string; uniqueName?: string }>;
  brand?: { name?: string };
  product?: { name?: string };
  images?: { urls?: { small?: string; medium?: string; large?: string } };
  unit?: { name?: string; shortName?: string };
  volume?: number;
  quantity?: number;
}

interface MarktguruResponse {
  results?: MarktguruResult[];
}

export async function fetchMarktguruDeals(plz: string): Promise<ScrapedDeal[]> {
  const cleanPlz = /^\d{5}$/.test(plz.trim()) ? plz.trim() : "10115";
  const url = new URL("https://api.marktguru.de/api/v1/offers/search");
  url.searchParams.set("as", "web");
  url.searchParams.set("limit", "40");
  url.searchParams.set("offset", "0");
  url.searchParams.set("q", "Monster");
  url.searchParams.set("zipCode", cleanPlz);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "x-apikey": DEFAULT_API_KEY,
        "x-clientkey": DEFAULT_CLIENT_KEY,
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Marktguru HTTP ${res.status}: ${res.statusText}`);
    }

    const data = (await res.json()) as MarktguruResponse;
    const results = Array.isArray(data.results) ? data.results : [];
    const deals: ScrapedDeal[] = [];

    for (const item of results) {
      const price = parseDePrice(item.price);
      if (!price) continue;

      const brandName = (item.brand?.name || "").trim();
      const productName = (item.product?.name || "").trim();
      let title = "Monster Energy Drink";
      if (brandName && productName) {
        if (productName.toLowerCase().startsWith(brandName.toLowerCase())) {
          title = productName;
        } else if (
          brandName.toLowerCase().endsWith("energy") &&
          productName.toLowerCase().startsWith("energy ")
        ) {
          title = `${brandName} ${productName.slice("energy ".length)}`;
        } else {
          title = `${brandName} ${productName}`;
        }
      } else if (brandName || productName) {
        title = brandName || productName;
      } else if (item.description) {
        title = item.description.split("\n")[0]?.slice(0, 80) || "Monster Energy Drink";
      }
      const description = item.description || "";

      if (!isMonsterEnergyProduct(title, description)) continue;

      const advertiserName = item.advertisers?.[0]?.name || "Anderer Markt";
      const fullText = `${title} ${description}`;
      const retailerId = detectRetailerId(advertiserName, fullText);

      const parsedPack = detectPackAndVolume(fullText);
      const packSize =
        typeof item.quantity === "number" && item.quantity >= 1 && item.quantity <= 24
          ? Math.round(item.quantity)
          : parsedPack.packSize;
      const canVolumeMl =
        typeof item.volume === "number" && item.volume > 0
          ? item.unit?.shortName?.toLowerCase() === "ml"
            ? Math.round(item.volume)
            : item.volume <= 2
              ? Math.round(item.volume * 1000)
              : parsedPack.canVolumeMl
          : parsedPack.canVolumeMl;

      // Guard against bogus prices (e.g. < €0.45/can or > €3.99/can)
      const perCan = price / packSize;
      if (perCan < MIN_PLAUSIBLE_PRICE_PER_CAN || perCan > 3.99) continue;

      const apiLoyalty = Boolean(
        item.requiresLoyalityMembership || item.requiresLoyaltyMembership
      );
      const pricing = detectAppPricing(fullText, retailerId, price, apiLoyalty, packSize);
      const { flavorSlugs, productLine } = detectFlavorsAndLine(fullText);

      const validity = item.validityDates?.[0];
      const validFrom = toBerlinIsoDate(validity?.from, 0);
      const validTo = toBerlinIsoDate(validity?.to, 6);

      const uvp = parseDePrice(item.oldPrice);

      deals.push({
        externalId: `mg-${item.id}-${cleanPlz.slice(0, 2)}`,
        source: "marktguru",
        retailerId,
        title: title.trim(),
        description: description.trim() || null,
        productLine,
        flavorSlugs,
        packSize,
        canVolumeMl,
        regularSalePrice: pricing.regularSalePrice,
        appPrice: pricing.appPrice,
        uvpPrice: uvp && uvp > price ? uvp : null,
        requiresApp: pricing.requiresApp,
        appName: pricing.appName,
        appCondition: pricing.appCondition,
        pfandPerCan: 0.25,
        plzScope: cleanPlz,
        validFrom,
        validTo,
        sourceUrl: `https://www.marktguru.de/offers/${item.id}`,
        imageUrl: item.images?.urls?.medium || item.images?.urls?.small || null,
      });
    }

    return deals;
  } finally {
    clearTimeout(timeout);
  }
}
