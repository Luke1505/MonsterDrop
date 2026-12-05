"use client";

import { useMemo } from "react";
import { Calendar, TrendingDown } from "lucide-react";
import { formatEuro, formatShortDeDate } from "@/lib/pricing";
import { StoreLogo } from "./StoreLogo";
import type { EnrichedDealDTO, PriceHistoryPointDTO } from "./types";

interface WeekAndHistoryViewProps {
  deals: EnrichedDealDTO[];
  priceHistory: PriceHistoryPointDTO[];
  includePfand: boolean;
}

const DE_DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

export function WeekAndHistoryView({
  deals,
  priceHistory,
  includePfand,
}: WeekAndHistoryViewProps) {
  const pfandAdd = includePfand ? 0.25 : 0;

  // Build next 8 days starting today
  const days = useMemo(() => {
    const arr: Array<{ iso: string; weekday: string; label: string; isToday: boolean }> = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = 0; i < 8; i++) {
      const d = new Date(base.getTime() + i * 86400_000);
      const iso = d.toISOString().slice(0, 10);
      arr.push({
        iso,
        weekday: DE_DAYS[d.getDay()],
        label: `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.`,
        isToday: i === 0,
      });
    }
    return arr;
  }, []);

  // Aggregate priceHistory by date (lowest no-app & lowest with-app per day)
  const historyPoints = useMemo(() => {
    const byDate = new Map<string, { date: string; noApp: number | null; app: number | null }>();
    for (const h of priceHistory) {
      const prev = byDate.get(h.recordedDate) ?? {
        date: h.recordedDate,
        noApp: null,
        app: null,
      };
      if (h.bestNoAppPricePerCan != null) {
        prev.noApp =
          prev.noApp == null
            ? h.bestNoAppPricePerCan
            : Math.min(prev.noApp, h.bestNoAppPricePerCan);
      }
      if (h.bestAppPricePerCan != null) {
        prev.app =
          prev.app == null
            ? h.bestAppPricePerCan
            : Math.min(prev.app, h.bestAppPricePerCan);
      }
      byDate.set(h.recordedDate, prev);
    }
    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12);
  }, [priceHistory]);

  // SVG chart coordinates
  const chart = useMemo(() => {
    if (historyPoints.length < 2) return null;
    const allVals = historyPoints.flatMap((p) =>
      [p.noApp, p.app].filter((v): v is number => v != null)
    );
    const minP = Math.min(0.7, ...allVals) - 0.04;
    const maxP = Math.max(1.05, ...allVals) + 0.04;
    const w = 520;
    const h = 150;
    const padX = 24;
    const padY = 18;

    const toX = (i: number) =>
      padX + (i / Math.max(1, historyPoints.length - 1)) * (w - padX * 2);
    const toY = (v: number) =>
      h - padY - ((v - minP) / Math.max(0.01, maxP - minP)) * (h - padY * 2);

    const buildPath = (key: "noApp" | "app") => {
      const cmds: string[] = [];
      historyPoints.forEach((p, i) => {
        const v = p[key];
        if (v != null) {
          cmds.push(`${cmds.length === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`);
        }
      });
      return cmds.join(" ");
    };

    return {
      w,
      h,
      padX,
      sweetY: toY(0.88),
      noAppPath: buildPath("noApp"),
      appPath: buildPath("app"),
      lowest: Math.min(...allVals),
      toX,
      toY,
    };
  }, [historyPoints]);

  return (
    <section className="space-y-6">
      {/* 1. Weekly Deal Calendar (Next 8 Days) */}
      <div className="rounded-[24px] bg-[#121214] p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-4 w-4 text-[#a3e635]" />
          <div>
            <h2 className="font-display text-base uppercase tracking-wide text-white">
              Wochen-Kalender (nächste 8 Tage)
            </h2>
            <p className="text-xs text-zinc-400">
              Auf einen Blick: Wann läuft welches Angebot aus und wann starten die neuen Prospekte?
            </p>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <div className="min-w-[600px]">
            {/* Day Header Row */}
            <div className="grid grid-cols-12 gap-1 pb-2 text-center text-[11px] font-semibold">
              <div className="col-span-4 text-left text-zinc-500">Angebot</div>
              {days.map((day) => (
                <div
                  key={day.iso}
                  className={`col-span-1 rounded-lg py-1 tabular-nums ${
                    day.isToday
                      ? "bg-[#a3e635] font-extrabold text-black"
                      : "text-zinc-400"
                  }`}
                >
                  <div>{day.weekday}</div>
                  <div className="text-[10px] opacity-80">{day.label}</div>
                </div>
              ))}
            </div>

            {/* Timeline rows */}
            <div className="space-y-2 border-t border-white/[0.06] pt-3">
              {deals.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-500">
                  Keine aktiven oder kommenden Angebote im Kalender.
                </p>
              ) : (
                deals.map((deal) => (
                  <div
                    key={deal.id}
                    className="grid grid-cols-12 items-center gap-1 rounded-xl bg-[#18181c] px-2 py-2"
                  >
                    <div className="col-span-4 flex items-center gap-2.5 min-w-0 pr-2">
                      <StoreLogo retailer={deal.retailer} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">
                          {deal.retailer.name}{" "}
                          <span className="text-[#a3e635] tabular-nums">
                            {formatEuro((deal.metrics.effectivePerCan ?? 0) + pfandAdd)}
                          </span>
                        </div>
                        <div className="truncate text-[10px] text-zinc-400">
                          {deal.requiresApp ? `Nur ${deal.appName}` : "Ohne App"}
                          {deal.packSize > 1 ? ` · ${deal.packSize}er` : ""}
                        </div>
                      </div>
                    </div>

                    {days.map((day) => {
                      const active =
                        day.iso >= deal.validFrom && day.iso <= deal.validTo;
                      const isApp = deal.requiresApp;
                      return (
                        <div
                          key={day.iso}
                          className="col-span-1 flex items-center justify-center px-0.5"
                        >
                          {active ? (
                            <span
                              className={`h-6 w-full rounded-md ${
                                isApp
                                  ? "bg-amber-400/80"
                                  : (deal.metrics.effectivePerCan ?? 99) <= 0.8
                                    ? "bg-[#a3e635]"
                                    : "bg-sky-400/80"
                              }`}
                              title={`${deal.retailer.name} gültig am ${day.weekday}, ${day.label}`}
                            />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-white/[0.06]" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Legend */}
            <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#a3e635]" />
                Top-Preis (≤ 0,80 €)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-sky-400/80" />
                Normaler Deal (ohne App)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-400/80" />
                Nur mit Händler-App
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Price History Chart */}
      <div className="rounded-[24px] bg-[#121214] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <TrendingDown className="h-4 w-4 text-[#a3e635]" />
            <div>
              <h2 className="font-display text-base uppercase tracking-wide text-white">
                Historischer Preisverlauf
              </h2>
              <p className="text-xs text-zinc-400">
                Gesammelte Tiefstpreise pro 0,5 l Dose (zzgl. Pfand) · Sweet-Spot ≤ 0,88 €
              </p>
            </div>
          </div>

          {chart && (
            <div className="flex items-center gap-3 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#a3e635]" />
                Ohne App
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                Mit App
              </span>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 font-bold text-[#a3e635] tabular-nums">
                Tiefstwert: {formatEuro(chart.lowest)}
              </span>
            </div>
          )}
        </div>

        {chart ? (
          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chart.w} ${chart.h}`}
              className="h-40 w-full min-w-[340px]"
              role="img"
              aria-label="Monster Energy Preisverlauf"
            >
              <line
                x1={chart.padX}
                y1={chart.sweetY}
                x2={chart.w - chart.padX}
                y2={chart.sweetY}
                stroke="#a3e635"
                strokeOpacity="0.3"
                strokeDasharray="4 4"
              />
              <text
                x={chart.w - chart.padX}
                y={chart.sweetY - 5}
                textAnchor="end"
                className="fill-[#a3e635] text-[10px]"
              >
                0,88 € Sweet-Spot
              </text>

              {chart.noAppPath && (
                <path
                  d={chart.noAppPath}
                  fill="none"
                  stroke="#a3e635"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {chart.appPath && (
                <path
                  d={chart.appPath}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {historyPoints.map((p, i) => (
                <g key={p.date}>
                  {p.noApp != null && (
                    <circle
                      cx={chart.toX(i)}
                      cy={chart.toY(p.noApp)}
                      r="4"
                      fill="#a3e635"
                    />
                  )}
                  {p.app != null && (
                    <circle
                      cx={chart.toX(i)}
                      cy={chart.toY(p.app)}
                      r="4"
                      fill="#38bdf8"
                    />
                  )}
                </g>
              ))}
            </svg>
            <div className="mt-1 flex justify-between px-4 text-[11px] text-zinc-500 tabular-nums">
              <span>{formatShortDeDate(historyPoints[0].date)}</span>
              <span>
                {formatShortDeDate(
                  historyPoints[Math.floor(historyPoints.length / 2)].date
                )}
              </span>
              <span>
                {formatShortDeDate(historyPoints[historyPoints.length - 1].date)}
              </span>
            </div>
          </div>
        ) : (
          <p className="mt-4 rounded-2xl bg-[#18181c] p-5 text-center text-xs text-zinc-400">
            Mit jedem automatischen Sync baut sich dein lokaler Preisverlauf weiter auf.
          </p>
        )}
      </div>
    </section>
  );
}
