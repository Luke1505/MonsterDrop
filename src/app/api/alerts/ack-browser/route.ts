import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { alertDeliveries } from "@/db/schema";
import { inArray } from "drizzle-orm";

export async function POST(req: NextRequest) {
  await ensureDbReady();
  const body = (await req.json().catch(() => ({}))) as { ids?: number[] };
  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    return NextResponse.json({ updated: 0 });
  }

  await db
    .update(alertDeliveries)
    .set({ status: "sent" })
    .where(inArray(alertDeliveries.id, body.ids));

  return NextResponse.json({ updated: body.ids.length });
}
