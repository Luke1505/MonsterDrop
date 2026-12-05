"use client";

import { useState } from "react";
import { ArrowUpRight, Package } from "lucide-react";
import { formatEuro } from "@/lib/pricing";

interface OnlineTrayCardProps {
  bestLocalPerCan: number | null;
  includePfand: boolean;
  selectedFlavorName?: string;
}

export function OnlineTrayCard({
  bestLocalPerCan,
  includePfand,
  selectedFlavorName,
}: OnlineTrayCardProps) {
  // User can adjust observed Amazon / online 12er-Tray price (e.g. Spar-Abo 10,99€ - 14,99€)
  const [trayPrice, setTrayPrice] = useState("11.99");
  const parsedTray = parseFloat(trayPrice.replace(",", "."));
  const validTray = Number.isFinite(parsedTray) && parsedTray > 3 ? parsedTray : 11.99;

  const onlinePerCan = Math.round((validTray / 12) * 100) / 100;
  const pfandAdd = includePfand ? 0.25 : 0;

  const local12Total =
    bestLocalPerCan != null
      ? Math.round((bestLocalPerCan + pfandAdd) * 12 * 100) / 100
      : null;
  const online12Total = Math.round((onlinePerCan + pfandAdd) * 12 * 100) / 100;

  const diff12 =
    local12Total != null ? Math.round((online12Total - local12Total) * 100) / 100 : null;

  const query = encodeURIComponent(
    selectedFlavorName && selectedFlavorName !== "Alle Sorten"
      ? `Monster Energy ${selectedFlavorName} 12er Tray`
      : "Monster Energy 12 x 500ml Tray"
  );

  return (
    <section className="rounded-[24px] bg-[#121214] p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-[#a3e635]">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base uppercase tracking-wide text-white">
              Online 12er-Tray vs. Supermarkt
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              Lohnt sich ein Online-Tray (z.B. Amazon Spar-Abo) oder der Gang in den Supermarkt?
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <a
            href={`https://www.amazon.de/s?k=${query}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white hover:text-black"
          >
            Amazon 12er
            <ArrowUpRight className="h-3 w-3" />
          </a>
          <a
            href={`https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=${query}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white hover:text-black"
          >
            Idealo
            <ArrowUpRight className="h-3 w-3" />
          </a>
          <a
            href={`https://www.kaufland.de/s/?search_value=${query}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white hover:text-black"
          >
            Kaufland.de
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl bg-[#18181c] p-4 sm:grid-cols-3 sm:items-center">
        <div>
          <label className="block text-[11px] font-medium text-zinc-400">
            Online 12er-Tray Preis (€, zzgl. Pfand)
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={trayPrice}
              onChange={(e) => setTrayPrice(e.target.value)}
              className="w-24 rounded-xl bg-[#0d0d10] px-3 py-1.5 text-sm font-bold tabular-nums text-white outline-none ring-1 ring-white/10 focus:ring-[#a3e635]"
            />
            <span className="text-xs text-zinc-400 tabular-nums">
              = <strong className="text-white">{formatEuro(onlinePerCan + pfandAdd)}</strong>/Dose
            </span>
          </div>
        </div>

        <div className="text-xs tabular-nums">
          <div className="text-zinc-500">Supermarkt (12 Dosen)</div>
          <div className="mt-0.5 text-base font-bold text-white">
            {local12Total != null ? formatEuro(local12Total) : "–"}
            {bestLocalPerCan != null && (
              <span className="ml-1.5 text-xs font-normal text-zinc-400">
                ({formatEuro(bestLocalPerCan + pfandAdd)}/Dose)
              </span>
            )}
          </div>
        </div>

        <div className="text-xs tabular-nums sm:text-right">
          {diff12 == null ? (
            <span className="text-zinc-400">Kein lokaler Deal zum Vergleich</span>
          ) : diff12 > 0.1 ? (
            <>
              <div className="font-bold text-[#a3e635]">
                Supermarkt ist {formatEuro(diff12)} günstiger
              </div>
              <div className="text-zinc-400">Vor Ort kaufen lohnt sich</div>
            </>
          ) : diff12 < -0.1 ? (
            <>
              <div className="font-bold text-sky-400">
                Online-Tray ist {formatEuro(Math.abs(diff12))} günstiger
              </div>
              <div className="text-zinc-400">Bestellen lohnt sich</div>
            </>
          ) : (
            <div className="font-semibold text-zinc-200">Praktisch gleich teuer</div>
          )}
        </div>
      </div>
    </section>
  );
}
