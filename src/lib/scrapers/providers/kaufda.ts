import * as cheerio from "cheerio";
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

interface KaufdaCondition {
  other?: string;
  text?: string;
  label?: string;
  minimumPurchaseQuantity?: number;
}

interface KaufdaOfferItem {
  id?: string;
  publisherName?: string;
  title?: string;
  description?: string;
  brand?: string;
  validFrom?: string;
  validUntil?: string;
  parentContent?: {
    legacyId?: string;
    page?: { number?: number };
  };
  offerImages?: {
    url?: { normal?: string; thumbnail?: string; large?: string };
  };
  prices?: {
    mainPrice?: number;
    secondaryPrice?: number;
    description?: string;
    conditions?: KaufdaCondition[];
    showConditions?: boolean;
  };
}

/**
 * Fetches live German Monster Energy brochure offers from kaufDA's structured
 * __NEXT_DATA__ payload, including explicit loyalty/app conditions
 * (e.g. "Nur mit PENNY App", "Mit Lidl Plus", "REWE App") and brochure page links.
 */
export async function fetchKaufdaDeals(): Promise<ScrapedDeal[]> {
  const url = "https://www.kaufda.de/Angebote/Monster-Energy";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "de-DE,de;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`kaufDA HTTP ${res.status}: ${res.statusText}`);
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const nextDataText = $("#__NEXT_DATA__").text();
    if (!nextDataText) return [];

    const parsed = JSON.parse(nextDataText);
    const offersNode = parsed?.props?.pageProps?.pageInformation?.offers || {};

    const rawItems: KaufdaOfferItem[] = [
      ...(offersNode?.main?.items || []),
      ...(offersNode?.otherPublishers?.items || []),
      ...(offersNode?.topRanked?.items || []),
    ];

    const seen = new Set<string>();
    const deals: ScrapedDeal[] = [];

    for (const item of rawItems) {
      if (!item.id || seen.has(item.id)) continue;
      seen.add(item.id);

      const price = parseDePrice(item.prices?.mainPrice);
      if (!price) continue;

      const brand = item.brand || "Monster";
      const rawTitle = item.title || "Energy Drink";
      const title = rawTitle.toLowerCase().includes("monster")
        ? rawTitle
        : `${brand} ${rawTitle}`;
      const description = item.description || "";

      if (!isMonsterEnergyProduct(title, description)) continue;

      const conditionTexts = (item.prices?.conditions || [])
        .map((c) => c.other || c.text || c.label || "")
        .filter(Boolean);
      const conditionStr = [
        ...conditionTexts,
        item.prices?.description || "",
      ]
        .filter(Boolean)
        .join(" · ");

      const fullText = `${title} ${description} ${conditionStr}`;
      const retailerId = detectRetailerId(item.publisherName || "", fullText);
      const { packSize, canVolumeMl } = detectPackAndVolume(fullText);

      const perCan = price / packSize;
      if (perCan < MIN_PLAUSIBLE_PRICE_PER_CAN || perCan > 3.99) continue;

      const pricing = detectAppPricing(fullText, retailerId, price, false, packSize);

      const { flavorSlugs, productLine } = detectFlavorsAndLine(fullText);
      const validFrom = toBerlinIsoDate(item.validFrom, 0);
      const validTo = toBerlinIsoDate(item.validUntil, 6);
      const uvp = parseDePrice(item.prices?.secondaryPrice);

      const brochureId = item.parentContent?.legacyId;
      const pageNum = item.parentContent?.page?.number;
      const sourceUrl = brochureId
        ? `https://www.kaufda.de/webapp/viewer/${brochureId}${pageNum ? `?page=${pageNum}` : ""}`
        : url;

      const displayTitle =
        packSize > 1
          ? `Monster Energy ${packSize}er-Pack (${packSize} × ${(canVolumeMl / 1000).toFixed(1).replace(".", ",")} l)`
          : canVolumeMl === 553
            ? "Monster Energy Mega 553 ml"
            : "Monster Energy Drink 0,5 l";

      deals.push({
        externalId: `kd-${item.id}`,
        source: "kaufda",
        retailerId,
        title: displayTitle,
        description: description.trim() || null,
        productLine,
        flavorSlugs,
        packSize,
        canVolumeMl,
        regularSalePrice: pricing.regularSalePrice,
        appPrice: pricing.appPrice,
        uvpPrice: uvp && uvp > price ? uvp : Math.round(1.59 * packSize * 100) / 100,
        requiresApp: pricing.requiresApp,
        appName: pricing.appName,
        appCondition: conditionStr || pricing.appCondition,
        pfandPerCan: 0.25,
        plzScope:
          retailerId === "aldi-sued"
            ? "DE-SOUTH"
            : retailerId === "aldi-nord"
              ? "DE-NORTH"
              : "DE",
        validFrom,
        validTo,
        sourceUrl,
        imageUrl:
          item.offerImages?.url?.normal ||
          item.offerImages?.url?.thumbnail ||
          null,
      });
    }

    return deals;
  } finally {
    clearTimeout(timeout);
  }
}
