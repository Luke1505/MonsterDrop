import * as cheerio from "cheerio";
import {
  detectAppPricing,
  detectFlavorsAndLine,
  detectPackAndVolume,
  detectRetailerId,
  parseDePrice,
  toIsoDate,
  type ScrapedDeal,
} from "../parser";

export interface ScrapedForecast {
  retailerId: string;
  lastPrice: number | null;
  lastSeenText: string | null;
  nextForecastText: string | null;
  prospektUrl: string | null;
}

export interface AktionspreisResult {
  deals: ScrapedDeal[];
  forecasts: ScrapedForecast[];
}

const AKTIONSPRIES_PAGES = [
  { url: "https://www.aktionspreis.de/angebote/monster-energy-0-5l", defaultMl: 500, collectForecasts: true },
  { url: "https://www.aktionspreis.de/angebote/monster-energy-0-553l", defaultMl: 553, collectForecasts: false },
];

/**
 * Parses Aktionspreis.de's Monster Energy 0,5l & 0,553l (Mega) overview tables.
 * Extracts both active/upcoming offers AND "letzte Aktion / nächste Prognose"
 * per German retailer so the user sees complete market coverage.
 */
export async function fetchAktionspreisData(): Promise<AktionspreisResult> {
  const deals: ScrapedDeal[] = [];
  const forecasts: ScrapedForecast[] = [];
  const seenDealKeys = new Set<string>();
  const seenForecastRetailers = new Set<string>();

  for (const page of AKTIONSPRIES_PAGES) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch(page.url, {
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
        if (page.collectForecasts) {
          throw new Error(`Aktionspreis HTTP ${res.status}: ${res.statusText}`);
        }
        continue;
      }

      const html = await res.text();
      const $ = cheerio.load(html);

      $("tr").each((_, tr) => {
        const tds = $(tr).children("td");
        if (tds.length < 2) return;

        const firstTd = tds.eq(0);
        const middleTd = tds.eq(1);
        const lastTd = tds.eq(2);

        const firstLink = firstTd.find("a[href*='/prospekt/']").first();
        const href = firstLink.attr("href") || "";
        const titleAttr =
          firstLink.find("div[title]").attr("title") ||
          firstTd.find("[title]").attr("title") ||
          "";

        let retailerHint = titleAttr.replace(/\s*angebote$/i, "").trim();
        if (!retailerHint && href) {
          const m = href.match(/\/prospekt\/([a-z0-9-]+?)(?:-angebote)?(?:\/|$)/i);
          if (m) retailerHint = m[1].replace(/-/g, " ");
        }
        if (!retailerHint) return;

        const retailerId = detectRetailerId(retailerHint);
        if (retailerId === "other") return;

        const middleText = middleTd.text().replace(/\s+/g, " ").trim();
        const prospektHref =
          lastTd.find("a").first().attr("href") || href || null;
        const sourceUrl = prospektHref
          ? prospektHref.startsWith("http")
            ? prospektHref
            : `https://www.aktionspreis.de${prospektHref}`
          : page.url;

        if (/kein angebot verfügbar/i.test(middleText)) {
          if (page.collectForecasts && !seenForecastRetailers.has(retailerId)) {
            seenForecastRetailers.add(retailerId);
            const lastMatch = middleText.match(
              /letzte\s+Aktion\s+(\d+[.,]\d{2})\s*€\s*(vor\s+\d+\s+Wochen?|letzte\s+Woche|diese\s+Woche)?/i
            );
            const nextMatch = middleText.match(
              /(nächste\s+Aktion\s+in\s+ca\.\s+[\d\s\-–]+Wochen?)/i
            );
            forecasts.push({
              retailerId,
              lastPrice: lastMatch ? parseDePrice(lastMatch[1]) : null,
              lastSeenText: lastMatch
                ? `${lastMatch[1]} €${lastMatch[2] ? ` (${lastMatch[2].trim()})` : ""}`
                : null,
              nextForecastText: nextMatch ? nextMatch[1].trim() : null,
              prospektUrl: sourceUrl,
            });
          }
          return;
        }

        let price: number | null = null;
        middleTd.find("span.w3-round").each((__, span) => {
          if (price != null) return;
          const t = $(span).text().trim();
          const m = t.match(/^(\d+[.,]\d{2})\s*€$/);
          if (m) price = parseDePrice(m[1]);
        });

        if (price == null) {
          const m = middleText.match(/(?:^|\s)(\d+[.,]\d{2})\s*€/);
          if (m) price = parseDePrice(m[1]);
        }

        if (price == null || price < 0.45 || price > 25) return;

        const smallNote = middleTd.find("small").text().replace(/\s+/g, " ").trim();
        const fullText = `${retailerHint} Monster Energy ${page.defaultMl} ml ${middleText} ${smallNote}`;
        const pricing = detectAppPricing(fullText, retailerId, price, false);
        const { packSize } = detectPackAndVolume(smallNote || middleText);
        const canVolumeMl = page.defaultMl;

        const isMultiPackPerCan =
          packSize > 1 && price <= 1.8 && /beim\s*kauf\s*eines/i.test(smallNote);
        const totalPackPrice = isMultiPackPerCan
          ? Math.round(price * packSize * 100) / 100
          : price;
        const effectivePack = isMultiPackPerCan ? packSize : 1;

        const { flavorSlugs, productLine } = detectFlavorsAndLine(fullText);

        const inDaysMatch = middleText.match(/in\s+(\d+)\s+Tag/i);
        const validFrom = inDaysMatch
          ? toIsoDate(null, parseInt(inDaysMatch[1], 10))
          : toIsoDate(null, 0);

        const dateSpanText = middleTd.find("span").first().text().trim();
        const bisMatch =
          dateSpanText.match(/bis\s+(\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2}))/i) ||
          middleText.match(/bis\s+(\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2}))/i);
        const validTo = bisMatch ? toIsoDate(bisMatch[1], 5) : toIsoDate(null, 5);

        const key = `ap-${retailerId}-${canVolumeMl}-${totalPackPrice}-${effectivePack}-${validTo}`;
        if (seenDealKeys.has(key)) return;
        seenDealKeys.add(key);

        const title =
          effectivePack > 1
            ? `Monster Energy ${effectivePack}er-Pack (${effectivePack} × 0,5 l)`
            : canVolumeMl === 553
              ? "Monster Energy Mega 553 ml (wiederverschließbar)"
              : "Monster Energy Drink 0,5 l";

        const cleanDesc = smallNote
          ? `Verschiedene Sorten · ${smallNote}`
          : `Verschiedene Sorten, ${canVolumeMl} ml Dose zzgl. 0,25 € Pfand`;

        deals.push({
          externalId: key,
          source: "aktionspreis",
          retailerId,
          title,
          description: cleanDesc,
          productLine,
          flavorSlugs,
          packSize: effectivePack,
          canVolumeMl,
          regularSalePrice:
            pricing.regularSalePrice != null ? totalPackPrice : null,
          appPrice: pricing.appPrice != null ? totalPackPrice : null,
          uvpPrice: Math.round((canVolumeMl === 553 ? 1.89 : 1.59) * effectivePack * 100) / 100,
          requiresApp: pricing.requiresApp,
          appName: pricing.appName,
          appCondition: pricing.appCondition,
          pfandPerCan: 0.25,
          plzScope:
            retailerId === "aldi-sued"
              ? "DE-SOUTH"
              : retailerId === "aldi-nord"
                ? "DE-NORTH"
                : retailerId === "zimmermann"
                  ? "DE-NORTH"
                  : "DE",
          validFrom,
          validTo,
          sourceUrl,
          imageUrl: null,
        });
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  return { deals, forecasts };
}
