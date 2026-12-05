"use client";

import { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import type { SyncRunDTO } from "./types";

interface SyncStatusModalProps {
  open: boolean;
  onClose: () => void;
  defaultPlz: string;
  recentSyncs: SyncRunDTO[];
  onSyncComplete: () => Promise<void>;
}

interface LiveSyncResponse {
  plz: string;
  providers: Array<{
    provider: string;
    status: "success" | "error";
    dealsFound: number;
    dealsUpserted: number;
    errorMessage?: string;
  }>;
  totalUpserted: number;
  forecastsUpdated?: number;
  alertsTriggered: number;
}

export function SyncStatusModal({
  open,
  onClose,
  defaultPlz,
  recentSyncs,
  onSyncComplete,
}: SyncStatusModalProps) {
  const [syncPlz, setSyncPlz] = useState(
    /\d{5}/.test(defaultPlz) ? defaultPlz : "40547,40549"
  );
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<LiveSyncResponse | null>(null);

  if (!open) return null;

  async function triggerSync() {
    setSyncing(true);
    setResult(null);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plz: syncPlz }),
      });
      const data = await res.json();
      setResult(data);
      await onSyncComplete();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#141417] p-6 text-white shadow-2xl ring-1 ring-white/10 sm:rounded-3xl">
        <div className="flex items-start justify-between pb-4">
          <div>
            <h2 className="font-display text-xl uppercase tracking-wide">
              Live-Sync
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Auto-Sync läuft alle 3 Stunden · kaufDA + Marktguru + Aktionspreis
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

        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            maxLength={30}
            value={syncPlz}
            onChange={(e) =>
              setSyncPlz(e.target.value.replace(/[^\d,\s]/g, "").slice(0, 30))
            }
            placeholder="z.B. 40547,40549"
            className="flex-1 rounded-full bg-[#0b0b0d] px-4 py-2 text-sm tabular-nums text-white outline-none ring-1 ring-white/10 focus:ring-[#a3e635]"
          />
          <button
            type="button"
            disabled={syncing}
            onClick={triggerSync}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#a3e635] px-5 py-2 text-xs font-bold text-black hover:bg-[#bef264] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Lädt..." : "Jetzt synchronisieren"}
          </button>
        </div>

        {result && (
          <div className="font-spec mt-4 space-y-1.5 border border-[#262626] bg-[#080808] p-3 text-xs">
            <div className="flex items-center justify-between font-bold text-[#f3f3ee]">
              <span>PLZ {result.plz}</span>
              <span className="text-[#b4ff00]">
                {result.totalUpserted} DEALS · {result.forecastsUpdated ?? 0} PROGNOSEN
              </span>
            </div>
            {result.providers.map((p) => (
              <div
                key={p.provider}
                className="flex items-center justify-between border-t border-[#1c1c1c] pt-1.5 text-[11px]"
              >
                <span className="uppercase text-[#c4c4bd]">{p.provider}</span>
                <span
                  className={
                    p.status === "success" ? "text-[#b4ff00]" : "text-[#ff5a36]"
                  }
                >
                  {p.status === "success"
                    ? `${p.dealsFound} GEFUNDEN`
                    : p.errorMessage || "FEHLER"}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4">
          <h3 className="font-spec text-[10px] uppercase tracking-widest text-[#8a8a84]">
            LETZTE ABRUFE
          </h3>
          {recentSyncs.length === 0 ? (
            <p className="font-spec mt-2 text-xs text-[#6e6e68]">NOCH KEINE ABRUFE</p>
          ) : (
            <div className="font-spec mt-1.5 divide-y divide-[#1c1c1c] border border-[#242424]">
              {recentSyncs.slice(0, 6).map((run) => (
                <div
                  key={run.id}
                  className="flex items-center justify-between px-3 py-2 text-[11px]"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 ${
                        run.status === "success" ? "bg-[#b4ff00]" : "bg-[#ff5a36]"
                      }`}
                    />
                    <span className="uppercase text-[#f3f3ee]">{run.provider}</span>
                    <span className="text-[#6e6e68]">PLZ {run.plz}</span>
                  </div>
                  <span className="text-[#8a8a84]">
                    {run.status === "success" ? `${run.dealsUpserted} DEALS` : "ERR"} ·{" "}
                    {new Date(run.startedAt).toLocaleTimeString("de-DE", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
