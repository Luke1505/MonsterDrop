import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { deals, retailers } from "@/db/schema";
import { evaluateAlertsForDeals } from "@/lib/alerts/dispatcher";
import { queryDealsPayload } from "@/lib/deals-query";
import { checkRateLimit } from "@/lib/rate-limit";
import { ensurePlzsSynced } from "@/lib/scrapers/sync";
import type { AppMode } from "@/lib/pricing";
import { eq } from "drizzle-orm";

const createDealSchema = z
  .object({
    retailerId: z.string().min(1),
    title: z.string().min(3).max(140),
    description: z.string().max(600).optional().nullable(),
    flavorSlugs: z.array(z.string()).min(1).default(["all-varieties"]),
    packSize: z.coerce.number().int().min(1).max(24).default(1),
    canVolumeMl: z.coerce.number().int().min(200).max(1000).default(500),
    regularSalePrice: z.coerce.number().min(0.25).max(50).nullable().optional(),
    appPrice: z.coerce.number().min(0.25).max(50).nullable().optional(),
    uvpPrice: z.coerce.number().min(0.5).max(60).nullable().optional(),
    appName: z.string().max(80).nullable().optional(),
    appCondition: z.string().max(200).nullable().optional(),
    plzScope: z.string().min(2).max(60).default("DE"),
    validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    validTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    submittedBy: z.string().max(60).optional().nullable(),
    sourceUrl: z.string().url().optional().nullable().or(z.literal("")),
  })
  .refine((d) => d.regularSalePrice != null || d.appPrice != null, {
    message: "Mindestens ein Preis (ohne App oder mit App) muss angegeben werden.",
  });

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const plz = searchParams.get("plz")?.trim() || "40547,40549";
  const autoSync = searchParams.get("autoSync") !== "false";

  let syncedNow = false;
  if (autoSync && /\d{5}/.test(plz)) {
    try {
      const syncStatus = await ensurePlzsSynced(plz, 60);
      syncedNow = syncStatus.syncedNow;
    } catch {
      // Do not fail reads if external API is momentarily unreachable
    }
  }

  const ownedAppsParam = searchParams.get("ownedApps") || "";
  const ownedApps = ownedAppsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const payload = await queryDealsPayload({
    plz,
    appMode: (searchParams.get("appMode") || "all") as AppMode,
    ownedApps,
    retailer: searchParams.get("retailer") || "all",
    flavor: searchParams.get("flavor") || "all",
    search: searchParams.get("search") || "",
    sort: searchParams.get("sort") || "price",
  });

  return NextResponse.json({ ...payload, syncedNow });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "deals_post", 10, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Zu viele Meldungen. Bitte warte ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  await ensureDbReady();

  try {
    const body = await req.json();
    const parsed = createDealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Ungültige Eingaben", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = new Date().toISOString();
    const id = `community-${crypto.randomUUID().slice(0, 12)}`;

    const retailerRow = await db
      .select()
      .from(retailers)
      .where(eq(retailers.id, input.retailerId));
    const retailer = retailerRow[0];
    if (!retailer) {
      return NextResponse.json({ error: "Unbekannter Händler" }, { status: 400 });
    }

    const requiresApp = input.regularSalePrice == null && input.appPrice != null;
    const resolvedAppName =
      input.appPrice != null
        ? input.appName?.trim() || retailer.appName || "Händler-App"
        : null;

    const newDeal = {
      id,
      retailerId: input.retailerId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      productLine: input.flavorSlugs.includes("all-varieties") ? "all" : "specific",
      flavorSlugs: JSON.stringify(input.flavorSlugs),
      packSize: input.packSize,
      canVolumeMl: input.canVolumeMl,
      regularSalePrice: input.regularSalePrice ?? null,
      appPrice: input.appPrice ?? null,
      uvpPrice: input.uvpPrice ?? Math.round(1.59 * input.packSize * 100) / 100,
      requiresApp,
      appName: resolvedAppName,
      appCondition:
        input.appCondition?.trim() ||
        (requiresApp && resolvedAppName ? `Nur mit ${resolvedAppName}` : null),
      pfandPerCan: 0.25,
      plzScope: input.plzScope.trim().toUpperCase() || "DE",
      validFrom: input.validFrom,
      validTo: input.validTo,
      source: "community",
      externalId: id,
      sourceUrl: input.sourceUrl?.trim() || retailer.websiteUrl || null,
      imageUrl: null,
      confirmations: 1,
      reports: 0,
      submittedBy: input.submittedBy?.trim() || "Community",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(deals).values(newDeal);
    const alertsTriggered = await evaluateAlertsForDeals([newDeal]);

    return NextResponse.json({ deal: newDeal, alertsTriggered }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Fehler beim Speichern" },
      { status: 500 }
    );
  }
}
