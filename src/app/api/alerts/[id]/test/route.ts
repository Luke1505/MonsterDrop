import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { alertRules } from "@/db/schema";
import { dispatchNotification, sendWeeklyDigestForRule } from "@/lib/alerts/dispatcher";
import { eq } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id } = await context.params;
  const rows = await db.select().from(alertRules).where(eq(alertRules.id, id));
  const rule = rows[0];
  if (!rule) {
    return NextResponse.json({ error: "Alert rule not found" }, { status: 404 });
  }

  if (rule.scheduleType === "sunday_digest") {
    const digestResult = await sendWeeklyDigestForRule(rule, true);
    return NextResponse.json(digestResult, {
      status: digestResult.status === "failed" ? 400 : 200,
    });
  }

  const result = await dispatchNotification(rule, {
    retailerName: "REWE",
    title: "Monster Energy Ultra White / Original 0,5 l (Test-Alarm)",
    pricePerCan: Math.min(rule.maxPricePerCan, 0.77),
    usesApp: rule.includeAppDeals,
    appName: rule.includeAppDeals ? "REWE App" : null,
    regularPerCan: 0.88,
    validTo: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
    plzScope: rule.plz,
    sourceUrl: "https://www.rewe.de/angebote/",
    isTest: true,
  });

  return NextResponse.json(result, {
    status: result.status === "failed" ? 400 : 200,
  });
}
