import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { alertDeliveries, alertRules, deals } from "@/db/schema";
import { evaluateAlertsForDeals } from "@/lib/alerts/dispatcher";
import { extractOwnerToken, maskAlertTarget } from "@/lib/alerts/privacy";
import { checkRateLimit } from "@/lib/rate-limit";
import { desc, eq, inArray } from "drizzle-orm";

const createAlertSchema = z.object({
  name: z.string().min(2).max(80),
  maxPricePerCan: z.coerce.number().min(0.4).max(2.5),
  includeAppDeals: z.boolean().default(true),
  allowedApps: z.array(z.string()).default([]),
  plz: z.string().min(2).max(20).default("DE"),
  flavorFilter: z.string().default("all"),
  scheduleType: z.enum(["instant", "sunday_digest"]).default("instant"),
  channel: z.enum(["discord", "telegram", "email", "browser"]),
  target: z.string().min(1).max(500),
});

export async function GET(req: NextRequest) {
  await ensureDbReady();
  const ownerToken = extractOwnerToken(req);

  // Without a client token, return empty list so no other user's alerts are exposed
  if (!ownerToken) {
    return NextResponse.json({ rules: [], deliveries: [] });
  }

  const rules = await db
    .select()
    .from(alertRules)
    .where(eq(alertRules.ownerToken, ownerToken))
    .orderBy(desc(alertRules.createdAt));

  const ruleIds = rules.map((r) => r.id);
  const deliveries =
    ruleIds.length > 0
      ? await db
          .select()
          .from(alertDeliveries)
          .where(inArray(alertDeliveries.alertRuleId, ruleIds))
          .orderBy(desc(alertDeliveries.id))
          .limit(25)
      : [];

  return NextResponse.json({
    rules: rules.map((r) => ({
      ...r,
      ownerToken: undefined,
      target: maskAlertTarget(r.channel, r.target),
      allowedApps: JSON.parse(r.allowedApps || "[]") as string[],
    })),
    deliveries,
  });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "alerts_post", 10, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Zu viele Anfragen. Bitte warte ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  await ensureDbReady();

  const ownerToken = extractOwnerToken(req);
  if (!ownerToken) {
    return NextResponse.json(
      { error: "Client-Token fehlt. Bitte Seite neu laden." },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = createAlertSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Ungültige Alert-Konfiguration", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const now = new Date().toISOString();
  const id = `alert-${crypto.randomUUID().slice(0, 10)}`;

  const rule = {
    id,
    ownerToken,
    name: input.name.trim(),
    maxPricePerCan: Math.round(input.maxPricePerCan * 100) / 100,
    includeAppDeals: input.includeAppDeals,
    allowedApps: JSON.stringify(input.allowedApps),
    plz: input.plz.trim().toUpperCase() || "DE",
    flavorFilter: input.flavorFilter || "all",
    scheduleType: input.scheduleType || "instant",
    channel: input.channel,
    target: input.target.trim(),
    enabled: true,
    lastTriggeredAt: null,
    createdAt: now,
  };

  await db.insert(alertRules).values(rule);

  const activeDeals = await db.select().from(deals).where(eq(deals.isActive, true));
  const triggered = await evaluateAlertsForDeals(activeDeals);

  return NextResponse.json(
    {
      rule: {
        ...rule,
        ownerToken: undefined,
        target: maskAlertTarget(rule.channel, rule.target),
        allowedApps: input.allowedApps,
      },
      triggeredImmediately: triggered,
    },
    { status: 201 }
  );
}
