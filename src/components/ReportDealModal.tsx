"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { formatEuro, ratePricePerCan } from "@/lib/pricing";
import type { FlavorDTO, RetailerDTO } from "./types";

interface ReportDealModalProps {
  open: boolean;
  onClose: () => void;
  retailers: RetailerDTO[];
  flavors: FlavorDTO[];
  defaultPlz: string;
  defaultRetailerId?: string;
  onCreated: () => Promise<void>;
}

type PricingKind = "both" | "no_app" | "app_only";

export function ReportDealModal({
  open,
  onClose,
  retailers,
  flavors,
  defaultPlz,
  defaultRetailerId,
  onCreated,
}: ReportDealModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const nextSat = new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10);

  const [retailerId, setRetailerId] = useState(defaultRetailerId || "rewe");
  const [pricingKind, setPricingKind] = useState<PricingKind>("both");
  const [title, setTitle] = useState("Monster Energy Drink 0,5 l");
  const [regularPrice, setRegularPrice] = useState("0.88");
  const [appPrice, setAppPrice] = useState("0.77");
  const [appName, setAppName] = useState("REWE App");
  const [appCondition, setAppCondition] = useState("");
  const [packSize, setPackSize] = useState(1);
  const [selectedFlavors, setSelectedFlavors] = useState<string[]>(["all-varieties"]);
  const [plzScope, setPlzScope] = useState(defaultPlz || "40547,40549");
  const [validFrom, setValidFrom] = useState(today);
  const [validTo, setValidTo] = useState(nextSat);
  const [description, setDescription] = useState("");
  const [submittedBy, setSubmittedBy] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPlzScope(defaultPlz || "40547,40549");
    if (defaultRetailerId) {
      setRetailerId(defaultRetailerId);
      const r = retailers.find((item) => item.id === defaultRetailerId);
      setAppName(r?.appName || "");
      if (!r?.appName) setPricingKind("no_app");
    }
  }, [open, defaultRetailerId, defaultPlz, retailers]);

  if (!open) return null;

  function handleRetailerChange(nextId: string) {
    setRetailerId(nextId);
    const r = retailers.find((item) => item.id === nextId);
    if (r?.appName) {
      setAppName(r.appName);
    } else {
      setAppName("");
      if (pricingKind === "app_only") setPricingKind("no_app");
    }
  }

  function toggleFlavor(id: string) {
    if (id === "all-varieties") {
      setSelectedFlavors(["all-varieties"]);
      return;
    }
    setSelectedFlavors((prev) => {
      const withoutAll = prev.filter((x) => x !== "all-varieties");
      if (withoutAll.includes(id)) {
        const next = withoutAll.filter((x) => x !== id);
        return next.length === 0 ? ["all-varieties"] : next;
      }
      return [...withoutAll, id];
    });
  }

  const parsedReg = parseFloat(regularPrice.replace(",", "."));
  const parsedApp = parseFloat(appPrice.replace(",", "."));
  const previewPrice =
    pricingKind === "no_app"
      ? parsedReg
      : pricingKind === "app_only"
        ? parsedApp
        : Math.min(parsedReg || 99, parsedApp || 99);
  const previewPerCan =
    Number.isFinite(previewPrice) && previewPrice > 0 ? previewPrice / packSize : null;
  const previewRating = ratePricePerCan(previewPerCan);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        retailerId,
        title,
        description: description || null,
        flavorSlugs: selectedFlavors,
        packSize,
        canVolumeMl: 500,
        regularSalePrice:
          pricingKind === "app_only"
            ? null
            : Number.isFinite(parsedReg)
              ? parsedReg
              : null,
        appPrice:
          pricingKind === "no_app"
            ? null
            : Number.isFinite(parsedApp)
              ? parsedApp
              : null,
        appName: pricingKind === "no_app" ? null : appName || null,
        appCondition: pricingKind === "no_app" ? null : appCondition || null,
        plzScope: plzScope.trim() || "DE",
        validFrom,
        validTo,
        submittedBy: submittedBy || "Community",
      };

      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Konnte Deal nicht speichern.");
        return;
      }

      await onCreated();
      onClose();
    } catch {
      setError("Netzwerkfehler beim Speichern.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputCls =
    "w-full rounded-xl bg-[#0b0b0d] px-3.5 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-[#a3e635]";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-[#141417] p-6 text-white shadow-2xl ring-1 ring-white/10 sm:rounded-3xl">
        <div className="flex items-start justify-between pb-4">
          <div>
            <h2 className="font-display text-xl uppercase tracking-wide">
              Deal melden
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Angebot mit oder ohne Händler-App eintragen.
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                MARKT
              </label>
              <select
                value={retailerId}
                onChange={(e) => handleRetailerChange(e.target.value)}
                className={inputCls}
              >
                {retailers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.appName ? `(${r.appName})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                PACKUNG
              </label>
              <select
                value={packSize}
                onChange={(e) => setPackSize(Number(e.target.value))}
                className={inputCls}
              >
                <option value={1}>Einzeldose (0,5 l)</option>
                <option value={4}>4er-Pack (4 × 0,5 l)</option>
                <option value={6}>6er-Pack (6 × 0,5 l)</option>
                <option value={10}>10er-Pack (10 × 0,5 l)</option>
                <option value={12}>12er-Tray (12 × 0,5 l)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-spec mb-1.5 block text-[10px] uppercase text-[#8a8a84]">
              PREIS-TYP
            </label>
            <div className="grid grid-cols-3 border border-[#2a2a2a] bg-[#080808]">
              {[
                { id: "both", label: "OHNE + MIT APP" },
                { id: "no_app", label: "OHNE APP" },
                { id: "app_only", label: "NUR MIT APP" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPricingKind(opt.id as PricingKind)}
                  className={`font-spec px-2 py-2 text-[11px] font-bold uppercase transition-colors ${
                    pricingKind === opt.id
                      ? "bg-[#f3f3ee] text-black"
                      : "text-[#8a8a84] hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {pricingKind !== "app_only" && (
              <div>
                <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                  PREIS OHNE APP (€)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={regularPrice}
                  onChange={(e) => setRegularPrice(e.target.value)}
                  placeholder="0,88"
                  className={`${inputCls} font-spec`}
                />
              </div>
            )}

            {pricingKind !== "no_app" && (
              <div>
                <label className="font-spec mb-1 block text-[10px] uppercase text-[#b4ff00]">
                  PREIS MIT APP (€)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={appPrice}
                  onChange={(e) => setAppPrice(e.target.value)}
                  placeholder="0,77"
                  className={`${inputCls} font-spec border-[#b4ff00]/40`}
                />
              </div>
            )}
          </div>

          {previewPerCan != null && (
            <div className="font-spec flex items-center justify-between border border-[#262626] bg-[#080808] px-3 py-2 text-xs">
              <span className="text-[#a6a6a0]">
                EFFEKTIV:{" "}
                <strong className="text-[#f3f3ee]">
                  {formatEuro(previewPerCan)}/DOSE
                </strong>{" "}
                (+PFAND {formatEuro(previewPerCan + 0.25)})
              </span>
              <span className="font-bold text-[#b4ff00]">
                {previewRating.label}
              </span>
            </div>
          )}

          {pricingKind !== "no_app" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                  HÄNDLER-APP
                </label>
                <input
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="REWE App, Lidl Plus..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                  BEDINGUNG (OPTIONAL)
                </label>
                <input
                  type="text"
                  value={appCondition}
                  onChange={(e) => setAppCondition(e.target.value)}
                  placeholder="Coupon aktivieren"
                  className={inputCls}
                />
              </div>
            </div>
          )}

          <div>
            <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
              TITEL
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="font-spec mb-1.5 block text-[10px] uppercase text-[#8a8a84]">
              SORTEN
            </label>
            <div className="flex flex-wrap gap-1.5">
              {flavors.map((f) => {
                const selected = selectedFlavors.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggleFlavor(f.id)}
                    className={`inline-flex items-center gap-1.5 border px-2 py-1 text-xs transition-colors ${
                      selected
                        ? "border-[#b4ff00] bg-[#b4ff00] font-bold text-black"
                        : "border-[#262626] bg-[#080808] text-[#a6a6a0] hover:border-[#444] hover:text-white"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full border border-black/30"
                      style={{ backgroundColor: f.accentColor }}
                    />
                    {f.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                PLZ ODER DE
              </label>
              <input
                type="text"
                value={plzScope}
                onChange={(e) => setPlzScope(e.target.value)}
                className={`${inputCls} font-spec`}
              />
            </div>
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                AB
              </label>
              <input
                type="date"
                required
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className={`${inputCls} font-spec`}
              />
            </div>
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                BIS
              </label>
              <input
                type="date"
                required
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className={`${inputCls} font-spec`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                NOTIZ (OPTIONAL)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="z.B. REWE Niederkassel"
                className={inputCls}
              />
            </div>
            <div>
              <label className="font-spec mb-1 block text-[10px] uppercase text-[#8a8a84]">
                NAME (OPTIONAL)
              </label>
              <input
                type="text"
                value={submittedBy}
                onChange={(e) => setSubmittedBy(e.target.value)}
                placeholder="z.B. Luke"
                className={inputCls}
              />
            </div>
          </div>

          {error && (
            <p className="font-spec border border-[#ff5a36] bg-[#ff5a36]/10 px-3 py-2 text-xs text-[#ff5a36]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-white/[0.08] px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.14]"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#a3e635] px-5 py-2 text-xs font-bold text-black hover:bg-[#bef264] disabled:opacity-60"
            >
              {submitting ? "Speichere..." : "Veröffentlichen"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
