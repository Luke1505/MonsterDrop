"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Flag,
  MapPin,
  Share2,
  Smartphone,
  ThumbsUp,
} from "lucide-react";
import {
  formatEuro,
  formatShortDeDate,
  formatValidityBadge,
} from "@/lib/pricing";
import type { EnrichedDealDTO, FlavorDTO } from "./types";

interface DealRowProps {
  deal: EnrichedDealDTO;
  flavorsMap: Map<string, FlavorDTO>;
  includePfand: boolean;
  userPlz: string;
  onVote: (dealId: string, action: "confirm" | "report") => Promise<void>;
}

const SOURCE_NAMES: Record<string, string> = {
  kaufda: "kaufDA",
  marktguru: "Marktguru",
  aktionspreis: "Aktionspreis",
  community: "Community",
};

const QUICK_QTY = [1, 4, 6, 10, 12, 24];

export function DealRow({
  deal,
  flavorsMap,
  includePfand,
  userPlz,
  onVote,
}: DealRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [calcQty, setCalcQty] = useState(deal.packSize > 1 ? deal.packSize : 6);
  const [voting, setVoting] = useState<"confirm" | "report" | null>(null);
  const [voted, setVoted] = useState<"confirm" | "report" | null>(null);
  const [copied, setCopied] = useState(false);

  const { metrics, retailer } = deal;
  const validity = formatValidityBadge(deal.validFrom, deal.validTo);
  const pfandAdd = includePfand ? deal.pfandPerCan : 0;

  const effectiveCan =
    metrics.effectivePerCan != null ? metrics.effectivePerCan + pfandAdd : null;
  const regularCan =
    metrics.regularPerCan != null ? metrics.regularPerCan + pfandAdd : null;
  const appCan =
    metrics.appPerCan != null ? metrics.appPerCan + pfandAdd : null;

  const primaryPlz = userPlz.split(/[,\s]+/)[0] || "40547";
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${retailer.name} ${primaryPlz === "DE" ? "Deutschland" : primaryPlz}`
  )}`;

  const unitExPfand = metrics.effectivePerCan ?? 0;
  const goodsTotal = unitExPfand * calcQty;
  const pfandSum = deal.pfandPerCan * calcQty;
  const checkoutTotal = goodsTotal + pfandSum;
  const uvpPerCan = (deal.uvpPrice ?? 1.59 * deal.packSize) / deal.packSize;
  const savedVsUvp = Math.max(0, (uvpPerCan - unitExPfand) * calcQty);

  const specificFlavors = deal.flavorSlugs
    .filter((s) => s !== "all-varieties")
    .map((s) => flavorsMap.get(s))
    .filter((f): f is FlavorDTO => Boolean(f));

  async function handleVote(action: "confirm" | "report") {
    if (voting || voted) return;
    setVoting(action);
    try {
      await onVote(deal.id, action);
      setVoted(action);
    } finally {
      setVoting(null);
    }
  }

  async function handleShare() {
    const priceStr = formatEuro(effectiveCan);
    const appPart = deal.requiresApp ? ` (nur mit ${deal.appName || "App"})` : " (ohne App)";
    const text = `Monster Energy bei ${retailer.name}: ${priceStr}/Dose${appPart} · gültig ${formatShortDeDate(deal.validFrom)}–${formatShortDeDate(deal.validTo)}`;
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: `Monster Deal: ${retailer.name}`, text, url: shareUrl });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(`${text} ${shareUrl}`.trim());
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // user cancelled share sheet
    }
  }

  const isTopPrice = (metrics.effectivePerCan ?? 99) <= 0.8;

  return (
    <article className="overflow-hidden rounded-[22px] bg-[#121214] transition-colors hover:bg-[#17171a]">
      {/* Clickable Main Card Surface */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        className="cursor-pointer p-5 sm:p-6"
      >
        {/* Top Row: Store + Validity + Expand */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: retailer.color }}
            />
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-200">
              {retailer.name}
            </span>
            <span className="text-zinc-700">·</span>
            <span
              className={`text-xs font-medium ${
                validity.urgent
                  ? "text-amber-400"
                  : validity.upcoming
                    ? "text-sky-400"
                    : "text-zinc-400"
              }`}
            >
              {validity.upcoming
                ? `Ab ${formatShortDeDate(deal.validFrom)}`
                : validity.text}
            </span>
          </div>

          <span className="text-zinc-500">
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </div>

        {/* Main Content: Title/Specs left + Bold Price right */}
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-lg font-bold leading-snug text-white">
              {deal.title}
            </h3>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {deal.requiresApp ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  <Smartphone className="h-3 w-3" />
                  Nur {deal.appName || "App"}
                </span>
              ) : appCan != null && regularCan != null ? (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#a3e635]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#a3e635] tabular-nums">
                    <Smartphone className="h-3 w-3" />
                    {deal.appName || "App"} {formatEuro(appCan)}
                  </span>
                  <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300 tabular-nums">
                    Ohne App {formatEuro(regularCan)}
                  </span>
                </>
              ) : (
                <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-200">
                  Ohne App
                </span>
              )}

              {deal.packSize > 1 && metrics.effectiveTotal != null && (
                <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 text-[11px] text-zinc-400 tabular-nums">
                  {deal.packSize}er ={" "}
                  {formatEuro(
                    metrics.effectiveTotal + (includePfand ? metrics.pfandTotal : 0)
                  )}
                </span>
              )}

              {metrics.discountPercent != null && metrics.discountPercent >= 15 && (
                <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[11px] font-bold text-zinc-300 tabular-nums">
                  -{metrics.discountPercent}%
                </span>
              )}
            </div>

            {specificFlavors.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                {specificFlavors.slice(0, 3).map((f) => (
                  <span key={f.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: f.accentColor }}
                    />
                    {f.name}
                  </span>
                ))}
                {specificFlavors.length > 3 && (
                  <span className="text-zinc-500">+{specificFlavors.length - 3}</span>
                )}
              </div>
            )}
          </div>

          <div className="shrink-0 text-right tabular-nums">
            <div
              className={`font-display text-3xl leading-none sm:text-[38px] ${
                isTopPrice ? "text-[#a3e635]" : "text-white"
              }`}
            >
              {formatEuro(effectiveCan)}
            </div>
            <div className="mt-1.5 text-[11px] text-zinc-500">
              {metrics.effectivePerLiter != null && (
                <span>{formatEuro(metrics.effectivePerLiter)}/L · </span>
              )}
              <span>{includePfand ? "inkl. Pfand" : "+0,25 €"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Smooth Expandable Details + Brochure Thumbnail + Vorrat Calculator */}
      {expanded && (
        <div className="space-y-4 bg-[#0d0d0f] px-5 py-4 sm:px-6">
          {(deal.description || deal.imageUrl) && (
            <div className="flex items-start gap-3.5">
              {deal.imageUrl && (
                <img
                  src={deal.imageUrl}
                  alt={`${deal.title} bei ${retailer.name}`}
                  loading="lazy"
                  className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain p-1"
                />
              )}
              {deal.description && (
                <p className="text-xs leading-relaxed text-zinc-400">
                  {deal.description}
                </p>
              )}
            </div>
          )}

          {deal.appCondition && (
            <p className="rounded-xl bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              <strong>App-Hinweis:</strong> {deal.appCondition}
            </p>
          )}

          {/* Vorrat-Rechner */}
          <div className="rounded-2xl bg-[#141417] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-300">
                Vorrat-Rechner
              </span>
              <div className="flex items-center gap-1">
                {QUICK_QTY.map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setCalcQty(qty)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums transition-colors ${
                      calcQty === qty
                        ? "bg-white text-black"
                        : "bg-white/[0.06] text-zinc-400 hover:text-white"
                    }`}
                  >
                    {qty}×
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div>
                <div className="text-zinc-500">Ware ({calcQty}×)</div>
                <div className="mt-0.5 font-semibold text-white">
                  {formatEuro(goodsTotal)}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">Pfand</div>
                <div className="mt-0.5 font-semibold text-white">
                  +{formatEuro(pfandSum)}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">Kasse gesamt</div>
                <div className="mt-0.5 font-bold text-[#a3e635]">
                  {formatEuro(checkoutTotal)}
                </div>
              </div>
            </div>

            {savedVsUvp > 0.2 && (
              <p className="mt-2 text-[11px] text-zinc-400 tabular-nums">
                Ersparnis ggü. Normalpreis (~1,59 €):{" "}
                <strong className="text-[#a3e635]">{formatEuro(savedVsUvp)}</strong>
              </p>
            )}
          </div>

          {/* Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-black transition-colors hover:bg-[#a3e635]"
              >
                <MapPin className="h-3.5 w-3.5" />
                {retailer.name} ({primaryPlz})
              </a>

              {(deal.sourceUrl || retailer.websiteUrl) && (
                <a
                  href={deal.sourceUrl || retailer.websiteUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.14]"
                >
                  Prospekt
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )}

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.14]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#a3e635]" />
                    Kopiert
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    Teilen
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="mr-1 text-[11px] text-zinc-500">
                {SOURCE_NAMES[deal.source] || deal.source}
              </span>
              <button
                type="button"
                disabled={voting !== null || voted !== null}
                onClick={() => handleVote("confirm")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  voted === "confirm"
                    ? "bg-[#a3e635] text-black font-bold"
                    : "bg-white/[0.07] text-zinc-300 hover:bg-white/[0.14]"
                }`}
              >
                <ThumbsUp className="h-3 w-3" />
                {deal.confirmations}
              </button>
              <button
                type="button"
                disabled={voting !== null || voted !== null}
                onClick={() => handleVote("report")}
                title="Als abgelaufen / ausverkauft melden"
                className={`inline-flex items-center rounded-full p-1.5 transition-colors ${
                  voted === "report"
                    ? "bg-red-500/20 text-red-400"
                    : "bg-white/[0.07] text-zinc-400 hover:text-red-400"
                }`}
              >
                <Flag className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
