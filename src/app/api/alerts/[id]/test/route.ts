import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { alertRules } from "@/db/schema";
import { dispatchNotification, sendWeeklyDigestForRule } from "@/lib/alerts/dispatcher";
import { extractOwnerToken } from "@/lib/alerts/privacy";
import { checkRateLimit } from "@/lib/rate-limit";
import { and, eq } from "drizzle-orm";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(req, "alerts_test", 6, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { status: "failed", message: `Bitte warte ${rl.retryAfterSec}s vor dem nächsten Test.` },
      { status: 429 }
    );
  }

  await ensureDbReady();
  const ownerToken = extractOwnerToken(req);
  if (!ownerToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const rows = await db
    .select()
    .from(alertRules)
    .where(and(eq(alertRules.id, id), eq(alertRules.ownerToken, ownerToken)));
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
