import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { alertRules } from "@/db/schema";
import { extractOwnerToken, maskAlertTarget } from "@/lib/alerts/privacy";
import { and, eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const ownerToken = extractOwnerToken(req);
  if (!ownerToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    enabled?: boolean;
    maxPricePerCan?: number;
  };

  const existing = await db
    .select()
    .from(alertRules)
    .where(and(eq(alertRules.id, id), eq(alertRules.ownerToken, ownerToken)));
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
    .where(and(eq(alertRules.id, id), eq(alertRules.ownerToken, ownerToken)));

  const updated = await db.select().from(alertRules).where(eq(alertRules.id, id));
  return NextResponse.json({
    rule: {
      ...updated[0],
      ownerToken: undefined,
      target: maskAlertTarget(updated[0].channel, updated[0].target),
      allowedApps: JSON.parse(updated[0].allowedApps || "[]"),
    },
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const ownerToken = extractOwnerToken(req);
  if (!ownerToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  await db
    .delete(alertRules)
    .where(and(eq(alertRules.id, id), eq(alertRules.ownerToken, ownerToken)));
  return NextResponse.json({ deleted: id });
}
