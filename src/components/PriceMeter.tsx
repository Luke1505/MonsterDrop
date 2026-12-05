"use client";

import { formatEuro } from "@/lib/pricing";

interface PriceMeterProps {
  pricePerCanExPfand: number;
  uvpPerCan?: number;
}

/**
 * Compact benchmark scale showing where a deal sits between
 * historic German low (~0,69 €) and standard UVP (~1,59 €),
 * with mathematically aligned tick markers.
 */
export function PriceMeter({
  pricePerCanExPfand,
  uvpPerCan = 1.59,
}: PriceMeterProps) {
  const min = 0.69;
  const max = Math.max(1.59, uvpPerCan);
  const span = Math.max(0.01, max - min);
  const clamped = Math.min(max, Math.max(min, pricePerCanExPfand));
  const pct = ((clamped - min) / span) * 100;
  const goodPct = ((0.88 - min) / span) * 100;

  let verdict = "Normalpreis";
  let verdictColor = "text-zinc-400";
  if (pricePerCanExPfand <= 0.79) {
    verdict = "Absoluter Bestpreis — zuschlagen";
    verdictColor = "text-[#a3e635]";
  } else if (pricePerCanExPfand <= 0.89) {
    verdict = "Sehr guter Aktionspreis";
    verdictColor = "text-emerald-300";
  } else if (pricePerCanExPfand <= 0.99) {
    verdict = "Solider Angebotspreis";
    verdictColor = "text-sky-300";
  } else if (pricePerCanExPfand <= 1.19) {
    verdict = "Okay — oft günstiger zu haben";
    verdictColor = "text-amber-300";
  }

  return (
    <div className="rounded-2xl bg-[#141417] p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-zinc-300">Preis-Einordnung</span>
        <span className={`font-semibold ${verdictColor}`}>{verdict}</span>
      </div>

      <div className="relative mt-3 h-1.5 w-full rounded-full bg-gradient-to-r from-[#a3e635] via-amber-400/80 to-zinc-600">
        {/* Accurate tick mark at 0,88 € */}
        <span
          className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-white/30"
          style={{ left: `${goodPct}%` }}
        />
        {/* Current deal marker */}
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0d0d0f] bg-white shadow-md"
          style={{ left: `${pct}%` }}
        />
      </div>

      <div className="relative mt-2 h-4 text-[10px] text-zinc-500 tabular-nums">
        <span className="absolute left-0">0,69 € Tief</span>
        <span
          className="absolute -translate-x-1/2 text-zinc-400"
          style={{ left: `${goodPct}%` }}
        >
          0,88 €
        </span>
        <span className="absolute right-0">{formatEuro(max)} UVP</span>
      </div>
    </div>
  );
}
