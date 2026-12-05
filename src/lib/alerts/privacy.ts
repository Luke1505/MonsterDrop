import type { NextRequest } from "next/server";

/**
 * Masks sensitive notification targets (Discord webhooks, Telegram bot tokens, emails)
 * before sending alert rules back to the browser.
 */
export function maskAlertTarget(channel: string, target: string): string {
  if (channel === "browser") return "Dieser Browser";
  if (channel === "discord") {
    const m = target.match(/webhooks\/(\d{4,})/);
    return m ? `Discord Webhook #${m[1].slice(0, 6)}…` : "Discord Webhook (geschützt)";
  }
  if (channel === "telegram") {
    try {
      const parsed = JSON.parse(target) as { chatId?: string };
      const id = String(parsed.chatId || "");
      return id.length > 4
        ? `Telegram Chat ••••${id.slice(-4)}`
        : "Telegram Bot (geschützt)";
    } catch {
      return "Telegram Bot (geschützt)";
    }
  }
  if (channel === "email") {
    const [user, domain] = target.split("@");
    if (user && domain) {
      return `${user.slice(0, 2)}***@${domain}`;
    }
    return "E-Mail (geschützt)";
  }
  return "Geschützt";
}

export function extractOwnerToken(req: NextRequest): string | null {
  const token = req.headers.get("x-client-token")?.trim();
  if (!token || token.length < 12 || token.length > 128) return null;
  return token;
}
