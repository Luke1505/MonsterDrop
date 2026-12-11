import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeDealMetrics,
  formatValidityBadge,
  getAldiRegionForPlz,
  getBerlinDateStr,
  matchesPlzScope,
} from "../pricing";
import {
  detectAppPricing,
  detectPackAndVolume,
  detectRetailerId,
  isMonsterEnergyProduct,
  toBerlinIsoDate,
} from "../scrapers/parser";
import { maskAlertTarget } from "../alerts/privacy";
import { deduplicateDeals } from "../deals-query";
import type { EnrichedDealDTO } from "../../components/types";

describe("pricing calculations", () => {
  it("computes dual pricing correctly for no_app vs with_app modes", () => {
    const deal = {
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: 0.99,
      appPrice: 0.77,
      uvpPrice: 1.59,
      requiresApp: false,
      appName: "REWE App",
      pfandPerCan: 0.25,
    };

    const noApp = computeDealMetrics(deal, { appMode: "no_app" });
    assert.equal(noApp.eligibleForMode, true);
    assert.equal(noApp.effectivePerCan, 0.99);
    assert.equal(noApp.usesApp, false);

    const withApp = computeDealMetrics(deal, { appMode: "with_app" });
    assert.equal(withApp.eligibleForMode, true);
    assert.equal(withApp.effectivePerCan, 0.77);
    assert.equal(withApp.usesApp, true);
    assert.equal(withApp.appSavingsPerCan, 0.22);
    assert.equal(withApp.rating.tier, "god");

    // Owned apps filter: user only owns Lidl Plus -> falls back to regular 0.99
    const wrongApp = computeDealMetrics(deal, {
      appMode: "all",
      ownedApps: ["Lidl Plus"],
    });
    assert.equal(wrongApp.effectivePerCan, 0.99);
    assert.equal(wrongApp.usesApp, false);
  });

  it("excludes app-only deals in no_app mode", () => {
    const appOnly = {
      packSize: 1,
      canVolumeMl: 500,
      regularSalePrice: null,
      appPrice: 0.88,
      uvpPrice: 1.59,
      requiresApp: true,
      appName: "PENNY App",
      pfandPerCan: 0.25,
    };

    const noApp = computeDealMetrics(appOnly, { appMode: "no_app" });
    assert.equal(noApp.eligibleForMode, false);

    const withApp = computeDealMetrics(appOnly, { appMode: "with_app" });
    assert.equal(withApp.eligibleForMode, true);
    assert.equal(withApp.effectivePerCan, 0.88);
  });

  it("calculates multipack per-can price and Pfand totals accurately", () => {
    const tenPack = {
      packSize: 10,
      canVolumeMl: 500,
      regularSalePrice: 8.89,
      appPrice: null,
      uvpPrice: 15.9,
      requiresApp: false,
      appName: null,
      pfandPerCan: 0.25,
    };

    const m = computeDealMetrics(tenPack, { appMode: "all" });
    assert.equal(m.effectivePerCan, 0.89);
    assert.equal(m.pfandTotal, 2.5);
    assert.equal(m.effectiveTotalWithPfand, 11.39);
  });
});

describe("PLZ & regional matching", () => {
  it("distinguishes ALDI Süd (Düsseldorf) vs ALDI Nord (Berlin)", () => {
    assert.equal(getAldiRegionForPlz("40547"), "south");
    assert.equal(getAldiRegionForPlz("40549"), "south");
    assert.equal(getAldiRegionForPlz("10115"), "north");

    assert.equal(matchesPlzScope("DE-SOUTH", "40547,40549"), true);
    assert.equal(matchesPlzScope("DE-NORTH", "40547,40549"), false);
    assert.equal(matchesPlzScope("DE", "40547,40549"), true);
    assert.equal(matchesPlzScope("40547", "40547,40549"), true);
    assert.equal(matchesPlzScope("10115", "40547,40549"), false);
  });
});

describe("German grocery NLP parser", () => {
  it("filters out non-energy Monster false positives", () => {
    assert.equal(
      isMonsterEnergyProduct("Monster Energy Drink", "0,5 l Dose zzgl. Pfand"),
      true
    );
    assert.equal(
      isMonsterEnergyProduct("Mattel Games Monster Truck Big Ricks", "Spielzeug"),
      false
    );
    assert.equal(
      isMonsterEnergyProduct("Monster Hunter Wilds", "PS5 Spiel"),
      false
    );
  });

  it("detects app-only and dual pricing conditions", () => {
    const pennyApp = detectAppPricing("Nur mit PENNY App 0,88 €", "penny", 0.88, false);
    assert.equal(pennyApp.requiresApp, true);
    assert.equal(pennyApp.appName, "PENNY App");
    assert.equal(pennyApp.appPrice, 0.88);
    assert.equal(pennyApp.regularSalePrice, null);

    const dual = detectAppPricing(
      "Ohne App 0,99 €, mit Lidl Plus 0,75 €",
      "lidl",
      0.99,
      false
    );
    assert.equal(dual.requiresApp, false);
    assert.equal(dual.regularSalePrice, 0.99);
    assert.equal(dual.appPrice, 0.75);
    assert.equal(dual.appName, "Lidl Plus");

    // Real-world Marktguru REWE Bonus cashback must subtract 0.10 from 0.89 -> 0.79, NEVER 0.10!
    const reweBonus = detectAppPricing(
      "Monster Energy Drink HINWEIS: MIT APP 0,10 € REWE BONUS versch. Sorten, je 0,5-l-Dose zzgl. 0.25 Pfand",
      "rewe",
      0.89,
      false
    );
    assert.equal(reweBonus.requiresApp, false);
    assert.equal(reweBonus.regularSalePrice, 0.89);
    assert.equal(reweBonus.appPrice, 0.79);
    assert.equal(reweBonus.appName, "REWE App");
    assert.match(reweBonus.appCondition || "", /0,10 € REWE Bonus/i);

    // Real-world Marktguru PENNY App direct price must remain 0.88 (vs 0.99 regular)
    const pennyDual = detectAppPricing(
      "Monster Energy Drink HINWEIS: MIT PENNY APP 0.88 € Versch. Sorten, zzgl. 0.25 Pfand, je 0,5 l",
      "penny",
      0.99,
      false
    );
    assert.equal(pennyDual.requiresApp, false);
    assert.equal(pennyDual.regularSalePrice, 0.99);
    assert.equal(pennyDual.appPrice, 0.88);
    assert.equal(pennyDual.appName, "PENNY App");

    // Never misread 0,25 € Pfand as an app price
    const pfandTrap = detectAppPricing(
      "Mit REWE App zzgl. 0,25 € Pfand",
      "rewe",
      0.89,
      false
    );
    assert.notEqual(pfandTrap.appPrice, 0.25);
  });

  it("parses multipacks, Mega 553ml, retailers, and Berlin UTC rollover dates", () => {
    assert.deepEqual(detectPackAndVolume("je 10 x 0,5 l zzgl. 2.50 Pfand"), {
      packSize: 10,
      canVolumeMl: 500,
    });
    assert.deepEqual(detectPackAndVolume("Monster Energy Mega 553 ml"), {
      packSize: 1,
      canVolumeMl: 553,
    });
    assert.equal(detectRetailerId("REWE Center"), "rewe");
    assert.equal(detectRetailerId("nahkauf"), "rewe");
    assert.equal(detectRetailerId("Ihr Kaufpark"), "rewe");
    assert.equal(
      detectRetailerId("Unbekannter Markt", "HINWEIS: MIT APP 0,10 € REWE BONUS"),
      "rewe"
    );
    assert.equal(detectRetailerId("trinkgut"), "trinkgut");

    // 23:00 UTC in winter is 00:00 next day in Europe/Berlin (CET UTC+1)
    assert.equal(toBerlinIsoDate("2026-12-06T23:00:00.000+0000"), "2026-12-07");
    assert.equal(toBerlinIsoDate("2026-12-06T23:00:00Z"), "2026-12-07");

    // 00:15 Monday CET (23:15 Sunday UTC) must already treat Monday 07.12. deals as active today!
    const mondayAfterMidnightCet = new Date("2026-12-06T23:15:00Z");
    assert.equal(getBerlinDateStr(0, mondayAfterMidnightCet), "2026-12-07");
    const lidlBadge = formatValidityBadge("2026-12-07", "2026-12-12", mondayAfterMidnightCet);
    assert.equal(lidlBadge.upcoming, false);
    assert.equal(lidlBadge.text, "Bis Sa, 12.12.");
  });
});

describe("alert privacy masking", () => {
  it("never leaks raw Discord webhook secrets, Telegram bot tokens, or full emails", () => {
    const discord = maskAlertTarget(
      "discord",
      "https://discord.com/api/webhooks/123456789012/SUPER_SECRET_TOKEN"
    );
    assert.equal(discord.includes("SUPER_SECRET_TOKEN"), false);

    const tg = maskAlertTarget(
      "telegram",
      JSON.stringify({ botToken: "99999:SECRET_BOT", chatId: "123456789" })
    );
    assert.equal(tg.includes("SECRET_BOT"), false);
    assert.equal(tg.includes("6789"), true);

    const email = maskAlertTarget("email", "luke@example.com");
    assert.equal(email, "lu***@example.com");
  });
});

describe("cross-source deal deduplication", () => {
  it("prefers Marktguru's exact Thursday start date over kaufDA's brochure-wide Monday date", () => {
    const lidlRetailer = {
      id: "lidl",
      name: "Lidl",
      color: "#0050AA",
      appName: "Lidl Plus",
      region: "nationwide",
      websiteUrl: "https://www.lidl.de",
    };

    const makeDeal = (overrides: Partial<EnrichedDealDTO>): EnrichedDealDTO => {
      const base = {
        id: "id-1",
        retailerId: "lidl",
        title: "Monster Energy Drink 0,5 l",
        description: "Versch. Sorten",
        productLine: "all",
        flavorSlugs: ["all-varieties"],
        packSize: 1,
        canVolumeMl: 500,
        regularSalePrice: 0.75,
        appPrice: null,
        uvpPrice: 1.59,
        requiresApp: false,
        appName: null,
        appCondition: null,
        pfandPerCan: 0.25,
        plzScope: "DE",
        validFrom: "2026-12-07",
        validTo: "2026-12-12",
        source: "kaufda",
        externalId: "kd-1",
        sourceUrl: "https://www.kaufda.de/webapp/viewer/1?page=74",
        imageUrl: "https://example.com/lidl.jpg",
        confirmations: 0,
        reports: 0,
        submittedBy: null,
        isActive: true,
        createdAt: "2026-12-06T20:00:00Z",
        updatedAt: "2026-12-06T20:00:00Z",
        retailer: lidlRetailer,
        ...overrides,
      };
      return {
        ...base,
        metrics: computeDealMetrics(base, { appMode: "all" }),
      };
    };

    const kaufdaLidl = makeDeal({
      id: "kaufda-lidl",
      source: "kaufda",
      validFrom: "2026-12-07", // brochure Monday
      validTo: "2026-12-12",
    });

    const marktguruLidl = makeDeal({
      id: "marktguru-lidl",
      source: "marktguru",
      validFrom: "2026-12-10", // actual offer Thursday!
      validTo: "2026-12-12",
      imageUrl: null,
    });

    const merged = deduplicateDeals([kaufdaLidl, marktguruLidl], "2026-12-07", "all", []);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].validFrom, "2026-12-10");
    assert.equal(merged[0].validTo, "2026-12-12");
    assert.equal(merged[0].imageUrl, "https://example.com/lidl.jpg");
  });
});
