"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPin, Plus, ThumbsUp } from "lucide-react";
import { StoreLogo } from "./StoreLogo";
import type { FlavorDTO, RetailerDTO } from "./types";

interface SightingDTO {
  id: string;
  retailerId: string;
  flavorId: string;
  plz: string;
  branchHint: string | null;
  confirmations: number;
  lastSeenAt: string;
  retailer: RetailerDTO;
  flavor: FlavorDTO;
}

interface FlavorRadarViewProps {
  plz: string;
  retailers: RetailerDTO[];
  flavors: FlavorDTO[];
}

const FEATURED_RARE_FLAVORS = [
  "ultra-strawberry-dreams",
  "bad-apple",
  "nitro-super-dry",
  "aussie-lemonade",
  "lewis-hamilton-zero",
  "ultra-peachy-keen",
  "pipeline-punch",
  "mango-loco",
  "ultra-white",
];

export function FlavorRadarView({
  plz,
  retailers,
  flavors,
}: FlavorRadarViewProps) {
  const [sightings, setSightings] = useState<SightingDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFlavor, setSelectedFlavor] = useState("all");

  // Quick sighting form
  const primaryPlz =
    plz
      .split(/[,\s]+/)
      .map((p) => p.trim())
      .find((p) => /^\d{5}$/.test(p)) || "40547";
  const [formRetailer, setFormRetailer] = useState("rewe");
  const [formFlavor, setFormFlavor] = useState("ultra-strawberry-dreams");
  const [formPlz, setFormPlz] = useState(primaryPlz);
  const [formBranch, setFormBranch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setFormPlz(primaryPlz);
  }, [primaryPlz]);

  const loadSightings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        plz,
        flavor: selectedFlavor,
      });
      const res = await fetch(`/api/sightings?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      setSightings(data.sightings || []);
    } finally {
      setLoading(false);
    }
  }, [plz, selectedFlavor]);

  useEffect(() => {
    void loadSightings();
  }, [loadSightings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/sightings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          retailerId: formRetailer,
          flavorId: formFlavor,
          plz: formPlz.trim(),
          branchHint: formBranch.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Konnte Sichtung nicht speichern.");
        return;
      }
      setFormBranch("");
      setFeedback("Sichtung gespeichert — danke für den Tipp!");
      await loadSightings();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirm(id: string) {
    const res = await fetch(`/api/sightings/${id}/confirm`, { method: "POST" });
    if (res.ok) {
      await loadSightings();
    }
  }

  const selectableFlavors = flavors.filter((f) => f.id !== "all-varieties");

  return (
    <section className="space-y-6">
      <div>
        <h2 className="font-display text-lg uppercase tracking-wide text-white">
          Sorten-Radar · Wo steht welche Sorte im Regal?
        </h2>
        <p className="mt-0.5 text-xs text-zinc-400">
          Viele Märkte führen nur Original &amp; Ultra White. Markiere seltene Sorten in deiner PLZ ({plz}), damit andere nicht umsonst suchen.
        </p>
      </div>

      {/* Quick Flavor Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedFlavor("all")}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            selectedFlavor === "all"
              ? "bg-white text-black"
              : "bg-[#121214] text-zinc-400 hover:text-white"
          }`}
        >
          Alle Sorten
        </button>
        {FEATURED_RARE_FLAVORS.map((fid) => {
          const fl = flavors.find((f) => f.id === fid);
          if (!fl) return null;
          const active = selectedFlavor === fl.id;
          return (
            <button
              key={fl.id}
              type="button"
              onClick={() => setSelectedFlavor(fl.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-white text-black"
                  : "bg-[#121214] text-zinc-300 hover:bg-[#1a1a1e]"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: fl.accentColor }}
              />
              {fl.name}
            </button>
          );
        })}
      </div>

      {/* Add Sighting Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[24px] bg-[#121214] p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Sorte im Regal gesehen? Kurz eintragen
          </h3>
          {feedback && (
            <span className="text-xs font-semibold text-[#a3e635]">{feedback}</span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
          <select
            value={formRetailer}
            onChange={(e) => setFormRetailer(e.target.value)}
            className="rounded-xl bg-[#0a0a0c] px-3 py-2.5 text-xs font-semibold text-white outline-none ring-1 ring-white/10 focus:ring-[#a3e635]"
          >
            {retailers
              .filter((r) => r.id !== "other")
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </select>

          <select
            value={formFlavor}
            onChange={(e) => setFormFlavor(e.target.value)}
            className="rounded-xl bg-[#0a0a0c] px-3 py-2.5 text-xs font-semibold text-white outline-none ring-1 ring-white/10 focus:ring-[#a3e635]"
          >
            {selectableFlavors.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            maxLength={5}
            required
            value={formPlz}
            onChange={(e) => setFormPlz(e.target.value.replace(/\D/g, "").slice(0, 5))}
            placeholder="PLZ (z.B. 40547)"
            className="rounded-xl bg-[#0a0a0c] px-3 py-2.5 text-xs tabular-nums text-white outline-none ring-1 ring-white/10 focus:ring-[#a3e635]"
          />

          <input
            type="text"
            value={formBranch}
            onChange={(e) => setFormBranch(e.target.value)}
            placeholder="Filiale (z.B. Niederkassel)"
            className="rounded-xl bg-[#0a0a0c] px-3 py-2.5 text-xs text-white placeholder:text-zinc-500 outline-none ring-1 ring-white/10 focus:ring-[#a3e635]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#a3e635] px-4 py-2 text-xs font-bold text-black hover:bg-[#bef264] disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Speichere..." : "Sichtung melden"}
          </button>
        </div>
      </form>

      {/* Sightings List */}
      {loading ? (
        <p className="text-xs text-zinc-400">Lade Sichtungen...</p>
      ) : sightings.length === 0 ? (
        <div className="rounded-[24px] bg-[#121214] p-8 text-center">
          <p className="text-sm font-bold text-white">
            Noch keine Sorten-Sichtungen für PLZ {plz}.
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Trag oben die erste Sichtung aus deinem Supermarkt ein (z.B. Bad Apple oder Ultra Strawberry Dreams bei REWE/trinkgut).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {sightings.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-[#121214] p-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <StoreLogo retailer={s.retailer} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: s.flavor.accentColor }}
                    />
                    <span className="truncate text-sm font-bold text-white">
                      {s.flavor.name}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-zinc-400">
                    {s.retailer.name}
                    {s.branchHint ? ` · ${s.branchHint}` : ""} · PLZ {s.plz}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500">
                    Zuletzt gesehen:{" "}
                    {new Date(s.lastSeenAt).toLocaleDateString("de-DE")}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${s.retailer.name} ${s.branchHint || ""} ${s.plz}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-white/[0.06] p-2 text-zinc-400 hover:text-white"
                  title="Auf Karte zeigen"
                >
                  <MapPin className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => handleConfirm(s.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-[#a3e635] hover:text-black"
                >
                  <ThumbsUp className="h-3 w-3" />
                  {s.confirmations}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
