import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { alertRules } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    enabled?: boolean;
    maxPricePerCan?: number;
  };

  const existing = await db.select().from(alertRules).where(eq(alertRules.id, id));
  if (!existing[0]) {
    return NextResponse.json({ error: "Alert rule not found" }, { status: 404 });
  }

  await db
    .update(alertRules)
    .set({
      ...(typeof body.enabled === "boolean" ? { enabled: body.enabled } : {}),
      ...(typeof body.maxPricePerCan === "number"
        ? { maxPricePerCan: Math.round(body.maxPricePerCan * 100) / 100 }
        : {}),
    })
    .where(eq(alertRules.id, id));

  const updated = await db.select().from(alertRules).where(eq(alertRules.id, id));
  return NextResponse.json({
    rule: {
      ...updated[0],
      allowedApps: JSON.parse(updated[0].allowedApps || "[]"),
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id } = await context.params;
  await db.delete(alertRules).where(eq(alertRules.id, id));
  return NextResponse.json({ deleted: id });
}
