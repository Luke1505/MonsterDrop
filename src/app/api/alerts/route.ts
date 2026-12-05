import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { alertDeliveries, alertRules, deals } from "@/db/schema";
import { evaluateAlertsForDeals } from "@/lib/alerts/dispatcher";
import { checkRateLimit } from "@/lib/rate-limit";
import { desc, eq } from "drizzle-orm";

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

export async function GET() {
  await ensureDbReady();
  const [rules, deliveries] = await Promise.all([
    db.select().from(alertRules).orderBy(desc(alertRules.createdAt)),
    db.select().from(alertDeliveries).orderBy(desc(alertDeliveries.id)).limit(25),
  ]);

  return NextResponse.json({
    rules: rules.map((r) => ({
      ...r,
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

  // Evaluate immediately against active non-seed deals (or all active deals)
  const activeDeals = await db.select().from(deals).where(eq(deals.isActive, true));
  const triggered = await evaluateAlertsForDeals(activeDeals);

  return NextResponse.json(
    {
      rule: { ...rule, allowedApps: input.allowedApps },
      triggeredImmediately: triggered,
    },
    { status: 201 }
  );
}
