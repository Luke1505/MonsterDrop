import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { flavors, flavorSightings, retailers } from "@/db/schema";
import { matchesPlzScope } from "@/lib/pricing";
import { checkRateLimit } from "@/lib/rate-limit";
import { and, desc, eq } from "drizzle-orm";

const createSightingSchema = z.object({
  retailerId: z.string().min(1),
  flavorId: z.string().min(1),
  plz: z.string().regex(/^\d{5}$/, "Bitte eine 5-stellige PLZ angeben"),
  branchHint: z.string().max(100).optional().nullable(),
});

export async function GET(req: NextRequest) {
  await ensureDbReady();
  const { searchParams } = new URL(req.url);
  const plz = searchParams.get("plz")?.trim() || "DE";
  const flavorId = searchParams.get("flavor") || "all";

  const [allRetailers, allFlavors, rows] = await Promise.all([
    db.select().from(retailers),
    db.select().from(flavors),
    db
      .select()
      .from(flavorSightings)
      .orderBy(desc(flavorSightings.lastSeenAt))
      .limit(100),
  ]);

  const retailerMap = new Map(allRetailers.map((r) => [r.id, r]));
  const flavorMap = new Map(allFlavors.map((f) => [f.id, f]));

  const sightings = rows
    .filter((row) => {
      if (flavorId !== "all" && row.flavorId !== flavorId) return false;
      if (plz && plz.toUpperCase() !== "DE" && !matchesPlzScope(row.plz, plz)) {
        return false;
      }
      return true;
    })
    .map((row) => {
      const retailer = retailerMap.get(row.retailerId);
      const flavor = flavorMap.get(row.flavorId);
      if (!retailer || !flavor) return null;
      return {
        ...row,
        retailer,
        flavor: {
          ...flavor,
          keywords: JSON.parse(flavor.keywords) as string[],
        },
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return NextResponse.json({ sightings });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "sightings_post", 15, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Zu viele Meldungen. Bitte warte ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  await ensureDbReady();
  const body = await req.json().catch(() => ({}));
  const parsed = createSightingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Ungültige Eingaben", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const now = new Date().toISOString();
  const branch = input.branchHint?.trim() || null;

  // Deduplicate identical sighting -> increment confirmations & refresh lastSeenAt
  const existing = await db
    .select()
    .from(flavorSightings)
    .where(
      and(
        eq(flavorSightings.retailerId, input.retailerId),
        eq(flavorSightings.flavorId, input.flavorId),
        eq(flavorSightings.plz, input.plz)
      )
    );

  if (existing.length > 0) {
    const current = existing[0];
    await db
      .update(flavorSightings)
      .set({
        confirmations: current.confirmations + 1,
        branchHint: branch || current.branchHint,
        lastSeenAt: now,
      })
      .where(eq(flavorSightings.id, current.id));
    return NextResponse.json({ id: current.id, merged: true }, { status: 200 });
  }

  const id = `sight-${crypto.randomUUID().slice(0, 10)}`;
  await db.insert(flavorSightings).values({
    id,
    retailerId: input.retailerId,
    flavorId: input.flavorId,
    plz: input.plz,
    branchHint: branch,
    confirmations: 1,
    lastSeenAt: now,
    createdAt: now,
  });

  return NextResponse.json({ id, merged: false }, { status: 201 });
}
