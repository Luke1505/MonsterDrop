import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { flavorSightings } from "@/db/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(req, "sightings_confirm", 30, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Bitte kurz warten." }, { status: 429 });
  }

  await ensureDbReady();
  const { id } = await context.params;
  const rows = await db
    .select()
    .from(flavorSightings)
    .where(eq(flavorSightings.id, id));
  const row = rows[0];
  if (!row) {
    return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  }

  const now = new Date().toISOString();
  await db
    .update(flavorSightings)
    .set({
      confirmations: row.confirmations + 1,
      lastSeenAt: now,
    })
    .where(eq(flavorSightings.id, id));

  return NextResponse.json({
    id,
    confirmations: row.confirmations + 1,
    lastSeenAt: now,
  });
}
