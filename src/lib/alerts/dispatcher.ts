import { db } from "@/db";
import { alertDeliveries, alertRules, retailers, type AlertRule, type Deal } from "@/db/schema";
import { computeDealMetrics, formatEuro, matchesPlzScope } from "@/lib/pricing";
import { and, eq } from "drizzle-orm";

export interface DispatchResult {
  status: "sent" | "failed" | "browser_pending";
  message: string;
}

function parseTelegramTarget(target: string): { botToken: string; chatId: string } | null {
  try {
    const parsed = JSON.parse(target);
    if (parsed.botToken && parsed.chatId) {
      return { botToken: String(parsed.botToken).trim(), chatId: String(parsed.chatId).trim() };
    }
  } catch {
    // fallback separator format: botToken::chatId
    const parts = target.split("::");
    if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
      return { botToken: parts[0].trim(), chatId: parts[1].trim() };
    }
  }
  return null;
}

export async function dispatchNotification(
  rule: Pick<AlertRule, "channel" | "target" | "name">,
  payload: {
    retailerName: string;
    title: string;
    pricePerCan: number;
    usesApp: boolean;
    appName: string | null;
    regularPerCan: number | null;
    validTo: string;
    plzScope: string;
    sourceUrl?: string | null;
    isTest?: boolean;
  }
): Promise<DispatchResult> {
  const priceText = formatEuro(payload.pricePerCan);
  const appText = payload.usesApp
    ? `mit ${payload.appName || "Händler-App"}`
    : "OHNE App";
  const prefix = payload.isTest ? "[TEST] " : "";
  const summary = `${prefix}Monster Energy bei ${payload.retailerName}: ${priceText}/Dose (${appText}) · gültig bis ${payload.validTo}`;

  if (rule.channel === "browser") {
    return {
      status: "browser_pending",
      message: summary,
    };
  }

  if (rule.channel === "discord") {
    const webhookUrl = rule.target.trim();
    if (!webhookUrl.startsWith("https://discord.com/api/webhooks/") && !webhookUrl.startsWith("https://discordapp.com/api/webhooks/")) {
      return { status: "failed", message: "Ungültige Discord Webhook URL" };
    }

    const embed = {
      title: `${prefix}⚡ Monster Deal: ${priceText} / Dose bei ${payload.retailerName}`,
      description: payload.title,
      color: 0x95d600,
      fields: [
        { name: "Effektiver Preis / Dose", value: `**${priceText}** (zzgl. Pfand)`, inline: true },
        { name: "App-Status", value: payload.usesApp ? `📱 ${payload.appName || "App nötig"}` : "✅ Ohne App", inline: true },
        ...(payload.regularPerCan != null && payload.usesApp
          ? [{ name: "Ohne App", value: formatEuro(payload.regularPerCan), inline: true }]
          : []),
        { name: "Gültig bis", value: payload.validTo, inline: true },
        { name: "Region / PLZ", value: payload.plzScope, inline: true },
      ],
      footer: { text: `Monster Deals DE · Regel: ${rule.name}` },
      ...(payload.sourceUrl ? { url: payload.sourceUrl } : {}),
    };

    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "Monster Deals DE", embeds: [embed] }),
      });
      if (!res.ok) {
        return { status: "failed", message: `Discord HTTP ${res.status}` };
      }
      return { status: "sent", message: summary };
    } catch (err) {
      return { status: "failed", message: err instanceof Error ? err.message : "Discord-Fehler" };
    }
  }

  if (rule.channel === "telegram") {
    const tg = parseTelegramTarget(rule.target);
    if (!tg) {
      return { status: "failed", message: "Telegram-Ziel muss Bot-Token und Chat-ID enthalten" };
    }

    const text = [
      `⚡ <b>${prefix}Monster Energy Deal!</b>`,
      `🏪 <b>${payload.retailerName}</b> — ${priceText} / Dose (zzgl. Pfand)`,
      `📱 ${payload.usesApp ? `Mit ${payload.appName || "Händler-App"}` : "Ohne App erhältlich!"}`,
      `📦 ${payload.title}`,
      `📅 Gültig bis: ${payload.validTo} · PLZ: ${payload.plzScope}`,
      payload.sourceUrl ? `🔗 ${payload.sourceUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const res = await fetch(`https://api.telegram.org/bot${tg.botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: tg.chatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      });
      if (!res.ok) {
        return { status: "failed", message: `Telegram HTTP ${res.status}` };
      }
      return { status: "sent", message: summary };
    } catch (err) {
      return { status: "failed", message: err instanceof Error ? err.message : "Telegram-Fehler" };
    }
  }

  if (rule.channel === "email") {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.ALERT_FROM_EMAIL || "alerts@monster-deals.local";
    if (!apiKey) {
      return {
        status: "failed",
        message: "RESEND_API_KEY nicht konfiguriert (.env setzen für E-Mail-Versand)",
      };
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [rule.target.trim()],
          subject: `${prefix}Monster Energy ${priceText}/Dose bei ${payload.retailerName}`,
          html: `<h2>${prefix}Monster Energy Angebot gefunden</h2>
            <p><strong>${payload.retailerName}</strong>: <strong>${priceText} / Dose</strong> (${appText}, zzgl. Pfand)</p>
            <p>${payload.title}</p>
            <p>Gültig bis ${payload.validTo} · Region: ${payload.plzScope}</p>`,
        }),
      });
      if (!res.ok) {
        return { status: "failed", message: `Resend HTTP ${res.status}` };
      }
      return { status: "sent", message: summary };
    } catch (err) {
      return { status: "failed", message: err instanceof Error ? err.message : "E-Mail-Fehler" };
    }
  }

  return { status: "failed", message: `Unbekannter Kanal: ${rule.channel}` };
}

export async function evaluateAlertsForDeals(candidateDeals: Deal[]): Promise<number> {
  if (candidateDeals.length === 0) return 0;

  const activeRules = await db
    .select()
    .from(alertRules)
    .where(eq(alertRules.enabled, true));
  if (activeRules.length === 0) return 0;

  const allRetailers = await db.select().from(retailers);
  const retailerMap = new Map(allRetailers.map((r) => [r.id, r]));

  let triggeredCount = 0;
  const now = new Date().toISOString();

  for (const rule of activeRules) {
    let allowedApps: string[] = [];
    try {
      allowedApps = JSON.parse(rule.allowedApps || "[]");
    } catch {
      allowedApps = [];
    }

    for (const deal of candidateDeals) {
      if (!deal.isActive) continue;
      if (!matchesPlzScope(deal.plzScope, rule.plz)) continue;

      // Flavor matching
      if (rule.flavorFilter && rule.flavorFilter !== "all") {
        let slugs: string[] = [];
        try {
          slugs = JSON.parse(deal.flavorSlugs || "[]");
        } catch {
          slugs = [];
        }
        if (!slugs.includes("all-varieties") && !slugs.includes(rule.flavorFilter)) {
          continue;
        }
      }

      const metrics = computeDealMetrics(deal, {
        appMode: rule.includeAppDeals ? "with_app" : "no_app",
        ownedApps: allowedApps,
      });

      if (!metrics.eligibleForMode || metrics.effectivePerCan == null) continue;
      if (metrics.effectivePerCan > rule.maxPricePerCan) continue;

      // Deduplicate: do not resend the same rule + deal pair
      const alreadySent = await db
        .select()
        .from(alertDeliveries)
        .where(
          and(
            eq(alertDeliveries.alertRuleId, rule.id),
            eq(alertDeliveries.dealId, deal.id)
          )
        );
      if (alreadySent.length > 0) continue;

      const retailerName = retailerMap.get(deal.retailerId)?.name ?? deal.retailerId;
      const dispatch = await dispatchNotification(rule, {
        retailerName,
        title: deal.title,
        pricePerCan: metrics.effectivePerCan,
        usesApp: metrics.usesApp,
        appName: deal.appName,
        regularPerCan: metrics.regularPerCan,
        validTo: deal.validTo,
        plzScope: deal.plzScope,
        sourceUrl: deal.sourceUrl,
      });

      await db.insert(alertDeliveries).values({
        alertRuleId: rule.id,
        dealId: deal.id,
        channel: rule.channel,
        status: dispatch.status,
        message: dispatch.message,
        sentAt: now,
      });

      if (dispatch.status === "sent" || dispatch.status === "browser_pending") {
        triggeredCount += 1;
        await db
          .update(alertRules)
          .set({ lastTriggeredAt: now })
          .where(eq(alertRules.id, rule.id));
      }
    }
  }

  return triggeredCount;
}
