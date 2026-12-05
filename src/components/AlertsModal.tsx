"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import { formatEuro } from "@/lib/pricing";
import type { AlertDeliveryDTO, AlertRuleDTO, FlavorDTO } from "./types";

interface AlertsModalProps {
  open: boolean;
  onClose: () => void;
  flavors: FlavorDTO[];
  availableApps: string[];
  defaultPlz: string;
}

function getOrCreateClientToken(): string {
  if (typeof window === "undefined") return "";
  const existing = localStorage.getItem("mp_clientToken");
  if (existing && existing.length >= 16) return existing;
  const fresh =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `${crypto.randomUUID()}-${Math.random().toString(36).slice(2, 10)}`
      : `tok-${Date.now()}-${Math.random().toString(36).slice(2, 16)}`;
  localStorage.setItem("mp_clientToken", fresh);
  return fresh;
}

export function AlertsModal({
  open,
  onClose,
  flavors,
  availableApps,
  defaultPlz,
}: AlertsModalProps) {
  const [rules, setRules] = useState<AlertRuleDTO[]>([]);
  const [deliveries, setDeliveries] = useState<AlertDeliveryDTO[]>([]);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("Monster ≤ 0,85 €");
  const [maxPrice, setMaxPrice] = useState("0.85");
  const [includeAppDeals, setIncludeAppDeals] = useState(true);
  const [allowedApps, setAllowedApps] = useState<string[]>([]);
  const [plz, setPlz] = useState(defaultPlz || "40547,40549");
  const [flavorFilter, setFlavorFilter] = useState("all");
  const [scheduleType, setScheduleType] = useState<"instant" | "sunday_digest">("instant");
  const [channel, setChannel] = useState<"discord" | "telegram" | "email" | "browser">("browser");
  const [target, setTarget] = useState("browser");
  const [tgBotToken, setTgBotToken] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/alerts", {
        headers: { "x-client-token": getOrCreateClientToken() },
      });
      const data = await res.json();
      setRules(data.rules || []);
      setDeliveries(data.deliveries || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadAlerts();
      setPlz(defaultPlz || "40547,40549");
    }
  }, [open, loadAlerts, defaultPlz]);

  if (!open) return null;

  async function requestBrowserPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setFeedback({ type: "err", text: "Browser unterstützt keine Benachrichtigungen." });
      return;
    }
    const perm = await Notification.requestPermission();
    setFeedback(
      perm === "granted"
        ? { type: "ok", text: "Browser-Benachrichtigungen aktiviert." }
        : { type: "err", text: "Berechtigung abgelehnt." }
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      let resolvedTarget = target;
      if (channel === "browser") {
        resolvedTarget = "browser";
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
          await Notification.requestPermission();
        }
      } else if (channel === "telegram") {
        resolvedTarget = JSON.stringify({
          botToken: tgBotToken.trim(),
          chatId: tgChatId.trim(),
        });
      }

      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-client-token": getOrCreateClientToken(),
        },
        body: JSON.stringify({
          name,
          maxPricePerCan: parseFloat(maxPrice.replace(",", ".")),
          includeAppDeals,
          allowedApps: includeAppDeals ? allowedApps : [],
          plz: plz.trim() || "DE",
          flavorFilter,
          scheduleType,
          channel,
          target: resolvedTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Fehler beim Erstellen." });
        return;
      }

      setFeedback({
        type: "ok",
        text: `Alarm gespeichert (${
          data.triggeredImmediately > 0
            ? `${data.triggeredImmediately} passende Deals sofort gemeldet`
            : "aktiv für neue Deals"
        }).`,
      });
      await loadAlerts();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTest(rule: AlertRuleDTO) {
    setFeedback(null);
    const res = await fetch(`/api/alerts/${rule.id}/test`, {
      method: "POST",
      headers: { "x-client-token": getOrCreateClientToken() },
    });
    const data = await res.json();
    if (rule.channel === "browser" && res.ok) {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification("MonsterDrop (Test)", { body: data.message, icon: "/icon-192.png" });
      }
    }
    setFeedback({
      type: res.ok ? "ok" : "err",
      text: res.ok ? `Test gesendet: ${data.message}` : `Fehler: ${data.message}`,
    });
  }

  async function handleToggle(rule: AlertRuleDTO) {
    await fetch(`/api/alerts/${rule.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-client-token": getOrCreateClientToken(),
      },
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    await loadAlerts();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/alerts/${id}`, {
      method: "DELETE",
      headers: { "x-client-token": getOrCreateClientToken() },
    });
    await loadAlerts();
  }

  function toggleAllowedApp(app: string) {
    setAllowedApps((prev) =>
      prev.includes(app) ? prev.filter((a) => a !== app) : [...prev, app]
    );
  }

  const inputCls =
    "w-full rounded-xl bg-[#0b0b0d] px-3.5 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-[#a3e635]";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-[#141417] p-6 text-white shadow-2xl ring-1 ring-white/10 sm:rounded-3xl">
        <div className="flex items-start justify-between pb-4">
          <div>
            <h2 className="font-display text-xl uppercase tracking-wide">
              Preisalarm
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Browser-Push, Discord, Telegram oder E-Mail.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/[0.08] p-2 text-zinc-300 hover:bg-white/[0.15] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {feedback && (
          <div
            className={`font-spec mt-4 border px-3 py-2 text-xs ${
              feedback.type === "ok"
                ? "border-[#b4ff00]/60 bg-[#b4ff00]/10 text-[#b4ff00]"
                : "border-[#ff5a36] bg-[#ff5a36]/10 text-[#ff5a36]"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleCreate} className="mt-4 space-y-3.5 rounded-2xl bg-[#0b0b0d] p-4 ring-1 ring-white/[0.06]">
          {/* Schedule Mode: Instant Alert vs Sunday Evening Digest */}
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#161619] p-1">
            <button
              type="button"
              onClick={() => {
                setScheduleType("instant");
                setName("Monster ≤ 0,85 €");
              }}
              className={`rounded-full py-1.5 text-xs font-bold transition-colors ${
                scheduleType === "instant"
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Sofort-Alarm (bei Preissturz)
            </button>
            <button
              type="button"
              onClick={() => {
                setScheduleType("sunday_digest");
                setName("Sonntags-Wochenvorschau");
              }}
              className={`rounded-full py-1.5 text-xs font-bold transition-colors ${
                scheduleType === "sunday_digest"
                  ? "bg-[#a3e635] text-black"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Sonntags-Digest (So 18:00)
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                NAME
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                MAX. €/DOSE
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className={`${inputCls} font-spec`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                PLZ
              </label>
              <input
                type="text"
                value={plz}
                onChange={(e) => setPlz(e.target.value)}
                className={`${inputCls} font-spec`}
              />
            </div>
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                SORTE
              </label>
              <select
                value={flavorFilter}
                onChange={(e) => setFlavorFilter(e.target.value)}
                className={inputCls}
              >
                <option value="all">Alle Sorten</option>
                {flavors
                  .filter((f) => f.id !== "all-varieties")
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 border border-[#222] bg-[#0e0e0e] p-3">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[#e4e4de]">
              <span>Auch Angebote mit Händler-App melden</span>
              <input
                type="checkbox"
                checked={includeAppDeals}
                onChange={(e) => setIncludeAppDeals(e.target.checked)}
                className="h-4 w-4 accent-[#b4ff00]"
              />
            </label>
            {includeAppDeals && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {availableApps.map((app) => {
                  const active = allowedApps.includes(app);
                  return (
                    <button
                      key={app}
                      type="button"
                      onClick={() => toggleAllowedApp(app)}
                      className={`font-spec border px-2 py-0.5 text-[10px] uppercase ${
                        active
                          ? "border-[#b4ff00] bg-[#b4ff00] font-bold text-black"
                          : "border-[#2a2a2a] bg-[#080808] text-[#8a8a84]"
                      }`}
                    >
                      {app}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="font-spec mb-1.5 block text-[10px] uppercase text-[#8a8a84]">
              KANAL
            </label>
            <div className="grid grid-cols-2 border border-[#2a2a2a] bg-[#080808] sm:grid-cols-4">
              {[
                { id: "browser", label: "BROWSER" },
                { id: "discord", label: "DISCORD" },
                { id: "telegram", label: "TELEGRAM" },
                { id: "email", label: "E-MAIL" },
              ].map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setChannel(ch.id as typeof channel);
                    setTarget(ch.id === "browser" ? "browser" : "");
                  }}
                  className={`font-spec py-2 text-[11px] font-bold uppercase ${
                    channel === ch.id
                      ? "bg-[#f3f3ee] text-black"
                      : "text-[#8a8a84] hover:text-white"
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>

          {channel === "browser" && (
            <div className="flex items-center justify-between border border-[#222] bg-[#0e0e0e] px-3 py-2 text-xs text-[#a6a6a0]">
              <span>Push-Benachrichtigung direkt im Browser.</span>
              <button
                type="button"
                onClick={requestBrowserPermission}
                className="font-spec border border-[#b4ff00] px-2.5 py-1 text-[10px] font-bold uppercase text-[#b4ff00] hover:bg-[#b4ff00] hover:text-black"
              >
                ERLAUBEN
              </button>
            </div>
          )}

          {channel === "discord" && (
            <input
              type="url"
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className={inputCls}
            />
          )}

          {channel === "telegram" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={tgBotToken}
                onChange={(e) => setTgBotToken(e.target.value)}
                placeholder="Bot Token (@BotFather)"
                className={inputCls}
              />
              <input
                type="text"
                required
                value={tgChatId}
                onChange={(e) => setTgChatId(e.target.value)}
                placeholder="Chat ID"
                className={inputCls}
              />
            </div>
          )}

          {channel === "email" && (
            <input
              type="email"
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="name@beispiel.de (erfordert RESEND_API_KEY)"
              className={inputCls}
            />
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#a3e635] px-5 py-2 text-xs font-bold text-black hover:bg-[#bef264] disabled:opacity-60"
            >
              {submitting ? "Speichere..." : "Alarm anlegen"}
            </button>
          </div>
        </form>

        <div className="mt-5">
          <h3 className="font-spec text-[10px] uppercase tracking-widest text-[#8a8a84]">
            AKTIVE REGELN [{rules.length}]
          </h3>
          {loading ? (
            <p className="mt-2 text-xs text-[#6e6e68]">Lade...</p>
          ) : rules.length === 0 ? (
            <p className="font-spec mt-2 border border-dashed border-[#2a2a2a] p-4 text-center text-xs text-[#6e6e68]">
              KEINE ALARME AKTIV
            </p>
          ) : (
            <div className="mt-2 divide-y divide-[#1e1e1e] border border-[#242424]">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#f3f3ee]">{r.name}</span>
                      <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-300">
                        {r.channel}
                      </span>
                      {r.scheduleType === "sunday_digest" && (
                        <span className="rounded-full bg-[#a3e635]/15 px-2 py-0.5 text-[10px] font-bold text-[#a3e635]">
                          So 18:00
                        </span>
                      )}
                    </div>
                    <p className="font-spec text-[11px] text-[#8a8a84]">
                      ≤ {formatEuro(r.maxPricePerCan)}/DOSE ·{" "}
                      {r.includeAppDeals ? "INKL. APP" : "OHNE APP"} · PLZ {r.plz}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleTest(r)}
                      className="font-spec border border-[#323232] px-2.5 py-1 text-[10px] font-bold uppercase text-[#e4e4de] hover:border-white"
                    >
                      TEST
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggle(r)}
                      className={`font-spec border px-2.5 py-1 text-[10px] font-bold uppercase ${
                        r.enabled
                          ? "border-[#b4ff00] text-[#b4ff00]"
                          : "border-[#323232] text-[#6e6e68]"
                      }`}
                    >
                      {r.enabled ? "AKTIV" : "AUS"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      className="p-1 text-[#6e6e68] hover:text-[#ff5a36]"
                      title="Löschen"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {deliveries.length > 0 && (
          <div className="mt-4 border-t border-[#202020] pt-3">
            <h3 className="font-spec text-[10px] uppercase tracking-widest text-[#6e6e68]">
              LETZTE AUSLÖSUNGEN
            </h3>
            <div className="font-spec mt-1.5 space-y-1 text-[11px] text-[#a6a6a0]">
              {deliveries.slice(0, 5).map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">{d.message || d.status}</span>
                  <span className="shrink-0 text-[#6e6e68]">
                    {new Date(d.sentAt).toLocaleString("de-DE")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
