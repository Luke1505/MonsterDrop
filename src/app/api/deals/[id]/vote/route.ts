import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { deals } from "@/db/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(req, "deals_vote", 30, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Zu viele Bewertungen. Bitte kurz warten." },
      { status: 429 }
    );
  }
  await ensureDbReady();
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  const action = body.action;

  if (action !== "confirm" && action !== "report") {
    return NextResponse.json(
      { error: "action must be 'confirm' or 'report'" },
      { status: 400 }
    );
  }

  const found = await db.select().from(deals).where(eq(deals.id, id));
  const deal = found[0];
  if (!deal) {
    return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  }

  const confirmations = action === "confirm" ? deal.confirmations + 1 : deal.confirmations;
  const reports = action === "report" ? deal.reports + 1 : deal.reports;
  const isActive = reports >= 5 && reports > confirmations ? false : deal.isActive;

  await db
    .update(deals)
    .set({
      confirmations,
      reports,
      isActive,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(deals.id, id));

  return NextResponse.json({ id, confirmations, reports, isActive });
}
