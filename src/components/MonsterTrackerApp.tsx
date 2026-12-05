"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  Bookmark,
  Calendar,
  ChevronDown,
  ClipboardCopy,
  Compass,
  Crosshair,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Tag,
  X,
} from "lucide-react";
import { DEFAULT_PLZ } from "@/lib/config";
import {
  computeDealMetrics,
  formatEuro,
  formatShortDeDate,
  formatWeekdayDeDate,
  getPlzRegionLabel,
  type AppMode,
} from "@/lib/pricing";
import { AlertsModal } from "./AlertsModal";
import { DealRow } from "./DealRow";
import { FilterPopover } from "./FilterPopover";
import { FlavorRadarView } from "./FlavorRadarView";
import { OnlineTrayCard } from "./OnlineTrayCard";
import { ReportDealModal } from "./ReportDealModal";
import { StoreLogo } from "./StoreLogo";
import { StoreMapView } from "./StoreMapView";
import { SyncStatusModal } from "./SyncStatusModal";
import { WeekAndHistoryView } from "./WeekAndHistoryView";
import type { DealsApiResponse, EnrichedDealDTO, FlavorDTO } from "./types";

const PLZ_PRESETS = [
  { label: "Düsseldorf 40547 & 40549", value: "40547,40549" },
  { label: "40547 (Lörick / Niederkassel)", value: "40547" },
  { label: "40549 (Heerdt / Oberkassel)", value: "40549" },
  { label: "Köln (50667)", value: "50667" },
  { label: "Berlin (10115)", value: "10115" },
  { label: "München (80331)", value: "80331" },
  { label: "Deutschlandweit (alle)", value: "DE" },
];

const CAN_LINES = [
  { id: "All", label: "Alle", swatch: "#a3e635" },
  { id: "Original", label: "Original", swatch: "#84cc16" },
  { id: "Ultra", label: "Ultra Zero", swatch: "#f4f4f5" },
  { id: "Juiced", label: "Juiced", swatch: "#38bdf8" },
  { id: "Rehab", label: "Rehab", swatch: "#f59e0b" },
  { id: "Nitro", label: "Nitro", swatch: "#bef264" },
];

export function MonsterTrackerApp({
  initialData,
}: {
  initialData: DealsApiResponse;
}) {
  const [data, setData] = useState<DealsApiResponse>(initialData);

  const [plz, setPlz] = useState(DEFAULT_PLZ);
  const [plzInput, setPlzInput] = useState(DEFAULT_PLZ);
  const [plzPopoverOpen, setPlzPopoverOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [appsPopoverOpen, setAppsPopoverOpen] = useState(false);
  const [fetchingPlz, setFetchingPlz] = useState(false);
  const [quickSyncing, setQuickSyncing] = useState(false);

  // Instant 0ms client-side filters
  const [appMode, setAppMode] = useState<AppMode>("all");
  const [ownedApps, setOwnedApps] = useState<string[]>([]);
  const [includePfand, setIncludePfand] = useState(false);
  const [retailerFilter, setRetailerFilter] = useState("all");
  const [canLine, setCanLine] = useState("All");
  const [flavorFilter, setFlavorFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"price" | "ending" | "discount">("price");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "deals" | "map" | "week" | "radar"
  >("deals");

  const [reportOpen, setReportOpen] = useState(false);
  const [reportRetailerId, setReportRetailerId] = useState<string | undefined>(
    undefined
  );
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const plzMenuRef = useRef<HTMLDivElement>(null);
  const appsMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcuts: "/" focuses search, "Escape" closes popovers/modals
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (plzMenuRef.current && !plzMenuRef.current.contains(e.target as Node)) {
        setPlzPopoverOpen(false);
      }
      if (appsMenuRef.current && !appsMenuRef.current.contains(e.target as Node)) {
        setAppsPopoverOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPlzPopoverOpen(false);
        setAppsPopoverOpen(false);
        setReportOpen(false);
        setAlertsOpen(false);
        setSyncOpen(false);
      } else if (
        e.key === "/" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    try {
      const savedPfand = localStorage.getItem("mp_pfand");
      if (savedPfand === "true") setIncludePfand(true);
      const savedMode = localStorage.getItem("mp_appMode") as AppMode | null;
      if (savedMode === "all" || savedMode === "no_app" || savedMode === "with_app") {
        setAppMode(savedMode);
      }
      const savedApps = localStorage.getItem("mp_ownedApps");
      if (savedApps) setOwnedApps(JSON.parse(savedApps));
      const savedPlz = localStorage.getItem("mp_plz");
      if (savedPlz) {
        setPlz(savedPlz);
        setPlzInput(savedPlz);
      }
      const bookmarks = localStorage.getItem("mp_savedDeals");
      if (bookmarks) setSavedIds(JSON.parse(bookmarks));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("mp_plz", plz);
      localStorage.setItem("mp_pfand", String(includePfand));
      localStorage.setItem("mp_appMode", appMode);
      localStorage.setItem("mp_ownedApps", JSON.stringify(ownedApps));
      localStorage.setItem("mp_savedDeals", JSON.stringify(savedIds));
    } catch {
      // ignore
    }
  }, [plz, includePfand, appMode, ownedApps, savedIds]);

  const reloadServerData = useCallback(async (targetPlz: string, autoSync = true) => {
    setFetchingPlz(true);
    try {
      const params = new URLSearchParams({
        plz: targetPlz,
        autoSync: String(autoSync),
      });
      const res = await fetch(`/api/deals?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as DealsApiResponse & { syncedNow?: boolean };
      setData(json);
      if (json.syncedNow) {
        setToast(`Live-Angebote für ${targetPlz} geladen & Auto-Sync aktiv.`);
        setTimeout(() => setToast(null), 3500);
      }

      if (
        json.pendingBrowserAlerts?.length > 0 &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        const ids: number[] = [];
        for (const alert of json.pendingBrowserAlerts) {
          new Notification("MonsterDrop Preisalarm", {
            body: alert.message || "Neues Monster Energy Angebot gefunden",
            icon: "/icon-192.png",
          });
          ids.push(alert.id);
        }
        fetch("/api/alerts/ack-browser", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        }).catch(() => {});
      }
    } finally {
      setFetchingPlz(false);
    }
  }, []);

  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      if (plz === DEFAULT_PLZ) return;
    }
    reloadServerData(plz);
  }, [plz, reloadServerData]);

  // Auto-refresh when returning to tab after 15+ min
  const lastFocusRefreshRef = useRef<number>(Date.now());
  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastFocusRefreshRef.current > 15 * 60_000) {
        lastFocusRefreshRef.current = Date.now();
        void reloadServerData(plz, false);
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [plz, reloadServerData]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleQuickSync() {
    setQuickSyncing(true);
    try {
      const targetPlz = /\d{5}/.test(plz) ? plz : "40547,40549";
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plz: targetPlz }),
      });
      const summary = await res.json();
      await reloadServerData(plz, false);
      showToast(
        `Aktualisiert · ${summary.totalUpserted} Angebote, ${summary.forecastsUpdated ?? 0} Prognosen.`
      );
    } catch {
      showToast("Aktualisierung fehlgeschlagen.");
    } finally {
      setQuickSyncing(false);
    }
  }

  async function handleVote(dealId: string, action: "confirm" | "report") {
    const res = await fetch(`/api/deals/${dealId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      await reloadServerData(plz, false);
      showToast(action === "confirm" ? "Bestätigt – danke!" : "Hinweis gespeichert.");
    }
  }

  function toggleSaveDeal(dealId: string) {
    setSavedIds((prev) => {
      const exists = prev.includes(dealId);
      const next = exists ? prev.filter((id) => id !== dealId) : [...prev, dealId];
      if (next.length === 0) setOnlySaved(false);
      return next;
    });
  }

  function applyPlz(nextPlz: string) {
    const clean = nextPlz.trim().toUpperCase();
    const normalized = clean === "" ? "DE" : clean;
    setPlz(normalized);
    setPlzInput(normalized);
    setPlzPopoverOpen(false);
  }

  function detectMyLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("Standortermittlung wird von diesem Browser nicht unterstützt.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locate?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          const json = await res.json();
          if (!res.ok || !json.plz) {
            showToast(json.error || "Konnte keine deutsche PLZ ermitteln.");
            return;
          }
          applyPlz(json.plz);
          showToast(`Standort erkannt: ${json.label} (${json.plz})`);
        } catch {
          showToast("Fehler bei der Standortermittlung.");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        showToast("Standort-Berechtigung wurde abgelehnt.");
      },
      { timeout: 8000 }
    );
  }

  function toggleOwnedApp(app: string) {
    setOwnedApps((prev) =>
      prev.includes(app) ? prev.filter((x) => x !== app) : [...prev, app]
    );
  }

  function resetAllFilters() {
    setAppMode("all");
    setRetailerFilter("all");
    setCanLine("All");
    setFlavorFilter("all");
    setSearch("");
    setSort("price");
    setOnlySaved(false);
  }

  const flavorsMap = useMemo(() => {
    const m = new Map<string, FlavorDTO>();
    for (const f of data.flavors) m.set(f.id, f);
    return m;
  }, [data.flavors]);

  const availableApps = useMemo(() => {
    const set = new Set<string>();
    for (const r of data.retailers) {
      if (r.appName) set.add(r.appName);
    }
    return Array.from(set);
  }, [data.retailers]);

  const computedDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: EnrichedDealDTO[] = [];

    for (const deal of data.deals) {
      if (onlySaved && !savedIds.includes(deal.id)) continue;

      const metrics = computeDealMetrics(deal, { appMode, ownedApps });
      if (!metrics.eligibleForMode) continue;
      if (retailerFilter !== "all" && deal.retailerId !== retailerFilter) continue;

      if (canLine !== "All") {
        const lineMatches =
          deal.flavorSlugs.includes("all-varieties") ||
          deal.flavorSlugs.some(
            (slug) => flavorsMap.get(slug)?.line === canLine
          );
        if (!lineMatches) continue;
      }

      if (
        flavorFilter !== "all" &&
        flavorFilter !== "all-varieties" &&
        !deal.flavorSlugs.includes("all-varieties") &&
        !deal.flavorSlugs.includes(flavorFilter)
      ) {
        continue;
      }

      if (q) {
        const hay = `${deal.title} ${deal.description || ""} ${deal.retailer.name} ${deal.appName || ""}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      list.push({ ...deal, metrics });
    }

    list.sort((a, b) => {
      if (sort === "ending") return a.validTo.localeCompare(b.validTo);
      if (sort === "discount") {
        return (b.metrics.discountPercent ?? 0) - (a.metrics.discountPercent ?? 0);
      }
      const pa = a.metrics.effectivePerCan ?? 99;
      const pb = b.metrics.effectivePerCan ?? 99;
      if (pa !== pb) return pa - pb;
      return a.validFrom.localeCompare(b.validFrom);
    });

    return list;
  }, [
    data.deals,
    appMode,
    ownedApps,
    retailerFilter,
    canLine,
    flavorFilter,
    search,
    sort,
    flavorsMap,
    onlySaved,
    savedIds,
  ]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayDeals = useMemo(
    () => computedDeals.filter((d) => d.validFrom <= todayStr),
    [computedDeals, todayStr]
  );
  const upcomingDeals = useMemo(
    () => computedDeals.filter((d) => d.validFrom > todayStr),
    [computedDeals, todayStr]
  );

  const pfandAdd = includePfand ? 0.25 : 0;
  const bestToday = todayDeals[0] ?? null;
  const bestUpcoming = upcomingDeals[0] ?? null;
  const bestOverall = computedDeals[0] ?? null;
  const primaryPlz = plz.split(/[,\s]+/)[0] || "40547";
  const lastSync = data.recentSyncs.find((s) => s.status === "success");

  const activeSavedCount = useMemo(
    () => data.deals.filter((d) => savedIds.includes(d.id)).length,
    [data.deals, savedIds]
  );

  const hasAnyActiveFilter =
    appMode !== "all" ||
    retailerFilter !== "all" ||
    canLine !== "All" ||
    flavorFilter !== "all" ||
    search.trim() !== "" ||
    onlySaved;

  const waitSavingPerCan =
    bestToday?.metrics.effectivePerCan != null &&
    bestUpcoming?.metrics.effectivePerCan != null &&
    bestUpcoming.metrics.effectivePerCan < bestToday.metrics.effectivePerCan
      ? Math.round(
          (bestToday.metrics.effectivePerCan - bestUpcoming.metrics.effectivePerCan) * 100
        ) / 100
      : null;

  async function copyShoppingList() {
    const saved = data.deals.filter((d) => savedIds.includes(d.id));
    if (saved.length === 0) return;
    const lines = [
      `Monster Einkaufsliste (${getPlzRegionLabel(plz)}):`,
      ...saved.map((d) => {
        const m = computeDealMetrics(d, { appMode, ownedApps });
        const p = m.effectivePerCan != null ? formatEuro(m.effectivePerCan + pfandAdd) : "–";
        const appNote = d.requiresApp ? ` [Nur ${d.appName || "App"}]` : " [Ohne App]";
        return `• ${d.retailer.name}: ${p}/Dose${appNote} — ${d.title} (${formatWeekdayDeDate(d.validFrom)} bis ${formatWeekdayDeDate(d.validTo)})`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("Einkaufsliste in Zwischenablage kopiert!");
    } catch {
      showToast("Konnte nicht kopieren.");
    }
  }

  const retailerOptions = useMemo(
    () => [
      { value: "all", label: "Alle Märkte" },
      ...data.retailers
        .filter((r) => r.id !== "other")
        .map((r) => ({ value: r.id, label: r.name, dotColor: r.color })),
    ],
    [data.retailers]
  );

  const flavorOptions = useMemo(
    () => [
      { value: "all", label: "Alle Sorten" },
      ...data.flavors
        .filter((f) => f.id !== "all-varieties")
        .map((f) => ({
          value: f.id,
          label: f.name,
          dotColor: f.accentColor,
          sublabel: f.sugarFree ? "Zero" : undefined,
        })),
    ],
    [data.flavors]
  );

  const sortOptions = [
    { value: "price", label: "Günstigste Dose" },
    { value: "ending", label: "Endet bald" },
    { value: "discount", label: "Höchster Rabatt" },
  ];

  return (
    <div className="min-h-screen bg-[#050505] pb-28 text-[#f5f5f7] sm:pb-24">
      {/* Sleek SNKRS / Spotify Header */}
      <header className="sticky top-0 z-30 bg-[#050505]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              className="font-display text-lg uppercase tracking-wide text-white"
            >
              MONSTER<span className="text-[#a3e635]">DROP</span>
            </a>

            {/* Inline Pill PLZ Selector */}
            <div ref={plzMenuRef} className="relative">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  applyPlz(plzInput);
                }}
                className="flex items-center rounded-full bg-[#141417] pl-3 pr-1 transition-colors focus-within:bg-[#1c1c20]"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#a3e635]" />
                <input
                  type="text"
                  maxLength={30}
                  value={plzInput}
                  onFocus={() => setPlzPopoverOpen(true)}
                  onChange={(e) => setPlzInput(e.target.value)}
                  placeholder="PLZ..."
                  aria-label="Postleitzahl"
                  className="w-24 bg-transparent px-2 py-1.5 text-xs font-semibold tabular-nums text-zinc-100 outline-none sm:w-36"
                />
                <button
                  type="button"
                  onClick={() => setPlzPopoverOpen((v) => !v)}
                  aria-label="PLZ Vorschläge"
                  className="rounded-full p-1 text-zinc-400 hover:text-white"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </form>

              {plzPopoverOpen && (
                <div className="absolute left-0 top-full z-40 mt-2 w-72 rounded-2xl bg-[#161619] p-3 shadow-2xl ring-1 ring-white/10">
                  <p className="px-1 text-[11px] leading-relaxed text-zinc-400">
                    Gib deine PLZ (oder mehrere wie{" "}
                    <strong className="text-zinc-200">40547, 40549</strong>) ein — neue PLZs werden direkt live geladen &amp; automatisch weiter synchronisiert.
                  </p>
                  <button
                    type="button"
                    onClick={() => applyPlz(plzInput)}
                    className="mt-2.5 w-full rounded-full bg-[#a3e635] px-3 py-2 text-xs font-bold text-black hover:bg-[#bef264]"
                  >
                    PLZ übernehmen &amp; live laden
                  </button>
                  <button
                    type="button"
                    disabled={locating}
                    onClick={detectMyLocation}
                    className="mt-1.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.14] disabled:opacity-60"
                  >
                    <Crosshair className={`h-3.5 w-3.5 text-[#a3e635] ${locating ? "animate-pulse" : ""}`} />
                    {locating ? "Ermittle Standort..." : "Meinen Standort verwenden"}
                  </button>
                  <div className="mt-2.5 space-y-0.5 border-t border-white/[0.06] pt-2">
                    {PLZ_PRESETS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => applyPlz(p.value)}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors ${
                          plz === p.value
                            ? "bg-white/10 font-bold text-[#a3e635]"
                            : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                        }`}
                      >
                        <span>{p.label}</span>
                        {plz === p.value && <span>✓</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleQuickSync}
              disabled={quickSyncing}
              title="Jetzt live aktualisieren"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#141417] text-zinc-300 transition-colors hover:bg-[#1e1e22] hover:text-white disabled:opacity-50 sm:w-auto sm:gap-1.5 sm:px-3.5"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${quickSyncing ? "animate-spin text-[#a3e635]" : ""}`}
              />
              <span className="hidden text-xs font-semibold sm:inline">Sync</span>
            </button>

            <button
              type="button"
              onClick={() => setAlertsOpen(true)}
              title="Preisalarm"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#141417] text-zinc-300 transition-colors hover:bg-[#1e1e22] hover:text-white sm:w-auto sm:gap-1.5 sm:px-3.5"
            >
              <Bell className="h-3.5 w-3.5" />
              <span className="hidden text-xs font-semibold sm:inline">Alarm</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setReportRetailerId(undefined);
                setReportOpen(true);
              }}
              className="hidden h-9 items-center gap-1 rounded-full bg-white px-4 text-xs font-bold text-black transition-colors hover:bg-[#a3e635] sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Deal</span>
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-20 right-4 z-50 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-black shadow-2xl sm:bottom-6 sm:right-6">
          {toast}
        </div>
      )}

      <main className="mx-auto max-w-5xl space-y-7 px-4 pt-3">
        {/* 2-PART SPOTLIGHT HERO: Instant Answer for TODAY + NEXT WEEK */}
        {bestOverall && (
          <section className="relative overflow-hidden rounded-[28px] bg-[#121214] p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
              {/* Main Drop Spotlight */}
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.14em]">
                  <span className="text-[#a3e635]">
                    {bestOverall.validFrom > todayStr
                      ? `Top-Drop · ${bestOverall.retailer.name}`
                      : `Bester Preis heute · ${bestOverall.retailer.name}`}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="font-medium tracking-normal normal-case text-zinc-400">
                    {getPlzRegionLabel(plz)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-6xl leading-none tracking-tight text-white sm:text-[82px] tabular-nums">
                    {formatEuro((bestOverall.metrics.effectivePerCan ?? 0) + pfandAdd)}
                  </span>
                  <span className="text-sm font-medium text-zinc-400">
                    / 0,5 l Dose
                  </span>
                  {bestOverall.metrics.discountPercent && (
                    <span className="rounded-full bg-[#a3e635]/15 px-2.5 py-0.5 text-xs font-bold text-[#a3e635] tabular-nums">
                      -{bestOverall.metrics.discountPercent}%
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm text-zinc-400">
                  <strong className="text-zinc-200">{bestOverall.title}</strong> ·{" "}
                  {bestOverall.validFrom > todayStr
                    ? `ab ${formatWeekdayDeDate(bestOverall.validFrom)} bis ${formatWeekdayDeDate(bestOverall.validTo)}`
                    : `gültig bis ${formatWeekdayDeDate(bestOverall.validTo)}`}{" "}
                  · {bestOverall.requiresApp ? `nur mit ${bestOverall.appName}` : "ohne App"}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${bestOverall.retailer.name} ${primaryPlz === "DE" ? "Deutschland" : primaryPlz}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-black transition-colors hover:bg-[#a3e635]"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {bestOverall.retailer.name} ({primaryPlz})
                  </a>
                  {(bestOverall.sourceUrl || bestOverall.retailer.websiteUrl) && (
                    <a
                      href={bestOverall.sourceUrl || bestOverall.retailer.websiteUrl || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                    >
                      Prospekt
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Right Side: Today vs Wait Comparison Card */}
              <div className="lg:col-span-5">
                {bestToday && bestUpcoming && bestOverall.id === bestUpcoming.id ? (
                  <div className="rounded-2xl bg-[#19191d] p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <span>Heute sofort im Markt</span>
                      <span className="text-zinc-500">
                        bis {formatShortDeDate(bestToday.validTo)}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StoreLogo retailer={bestToday.retailer} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white">
                            {bestToday.retailer.name}
                          </div>
                          <div className="truncate text-xs text-zinc-400">
                            {bestToday.packSize > 1
                              ? `${bestToday.packSize}er-Pack`
                              : "Einzeldose"}{" "}
                            · {bestToday.requiresApp ? bestToday.appName : "ohne App"}
                          </div>
                        </div>
                      </div>
                      <div className="font-display text-2xl text-white tabular-nums">
                        {formatEuro((bestToday.metrics.effectivePerCan ?? 0) + pfandAdd)}
                      </div>
                    </div>

                    {waitSavingPerCan != null && (
                      <div className="mt-3 border-t border-white/[0.06] pt-2.5 text-xs text-zinc-400 tabular-nums">
                        <strong className="text-[#a3e635]">
                          Warten spart {formatEuro(waitSavingPerCan * 12)}
                        </strong>{" "}
                        bei 12 Dosen ab {formatWeekdayDeDate(bestUpcoming.validFrom)}.
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#19191d] p-4 text-xs text-zinc-400">
                    <div className="font-semibold text-zinc-200">
                      Live-Überblick ({plz})
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-3 tabular-nums">
                      <div>
                        <div className="text-zinc-500">Heute aktiv</div>
                        <div className="mt-0.5 text-lg font-bold text-white">
                          {todayDeals.length} Deals
                        </div>
                      </div>
                      <div>
                        <div className="text-zinc-500">Ab nächster Woche</div>
                        <div className="mt-0.5 text-lg font-bold text-sky-400">
                          {upcomingDeals.length} Vorschau
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Can-Line Pills + Pfand Switch */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {CAN_LINES.map((line) => {
                  const active = canLine === line.id;
                  return (
                    <button
                      key={line.id}
                      type="button"
                      onClick={() => {
                        setCanLine(line.id);
                        setFlavorFilter("all");
                      }}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-white text-black"
                          : "bg-white/[0.05] text-zinc-400 hover:bg-white/[0.1] hover:text-white"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: line.swatch }}
                      />
                      {line.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setIncludePfand((v) => !v)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors tabular-nums ${
                  includePfand
                    ? "bg-[#a3e635]/20 text-[#a3e635]"
                    : "bg-white/[0.05] text-zinc-400 hover:text-white"
                }`}
              >
                +0,25 € Pfand {includePfand ? "an" : "aus"}
              </button>
            </div>
          </section>
        )}

        {/* TOP VIEW NAVIGATION TABS (keeps all 6 features super clean & uncluttered) */}
        <nav
          aria-label="Bereiche"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl bg-[#111114] p-1.5"
        >
          {[
            { id: "deals", label: "Angebote", icon: Tag, badge: computedDeals.length },
            { id: "map", label: "Filial-Karte", icon: MapPin },
            { id: "week", label: "Woche & Verlauf", icon: Calendar },
            { id: "radar", label: "Sorten-Radar", icon: Compass },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-white text-black"
                    : "text-zinc-400 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {tab.badge != null && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                      active
                        ? "bg-black/15 text-black"
                        : "bg-white/[0.08] text-zinc-400"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {activeTab === "map" && (
          <StoreMapView
            plz={plz}
            deals={computedDeals}
            retailers={data.retailers}
            includePfand={includePfand}
          />
        )}

        {activeTab === "week" && (
          <WeekAndHistoryView
            deals={computedDeals}
            priceHistory={data.priceHistory || []}
            includePfand={includePfand}
          />
        )}

        {activeTab === "radar" && (
          <FlavorRadarView
            plz={plz}
            retailers={data.retailers}
            flavors={data.flavors}
          />
        )}

        {activeTab === "deals" && (
        <>
        {/* CLEAN CUSTOM-POPOVER FILTER BAR (Zero native OS select dropdowns!) */}
        <section className="flex flex-wrap items-center gap-2">
          {/* App Mode Pill Toggle (desktop; mirrored in mobile thumb bar) */}
          <div className="hidden rounded-full bg-[#121214] p-1 sm:inline-flex">
            {[
              { id: "all", label: "Alle" },
              { id: "no_app", label: "Ohne App" },
              { id: "with_app", label: "Mit App" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAppMode(m.id as AppMode)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  appMode === m.id
                    ? "bg-white text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* My Apps Dropdown */}
          <div ref={appsMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAppsPopoverOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                ownedApps.length > 0
                  ? "bg-[#a3e635]/20 text-[#a3e635]"
                  : "bg-[#121214] text-zinc-300 hover:bg-[#1a1a1e]"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Meine Apps{ownedApps.length > 0 ? ` (${ownedApps.length})` : ""}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {appsPopoverOpen && (
              <div className="absolute left-0 top-full z-40 mt-2 w-60 rounded-2xl bg-[#161619] p-3 shadow-2xl ring-1 ring-white/10">
                <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-zinc-400">
                  <span>Deine Supermarkt-Apps</span>
                  {ownedApps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setOwnedApps([])}
                      className="text-[#a3e635] underline"
                    >
                      Alle
                    </button>
                  )}
                </div>
                <div className="mt-2 space-y-1">
                  {availableApps.map((app) => (
                    <label
                      key={app}
                      className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-xs text-zinc-200 hover:bg-white/[0.06]"
                    >
                      <input
                        type="checkbox"
                        checked={ownedApps.includes(app)}
                        onChange={() => toggleOwnedApp(app)}
                        className="h-3.5 w-3.5 accent-[#a3e635]"
                      />
                      <span>{app}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Custom Dark Popovers */}
          <FilterPopover
            label="Markt"
            value={retailerFilter}
            options={retailerOptions}
            onChange={setRetailerFilter}
          />

          <FilterPopover
            label="Sorte"
            value={flavorFilter}
            options={flavorOptions}
            onChange={setFlavorFilter}
          />

          {activeSavedCount > 0 && (
            <button
              type="button"
              onClick={() => setOnlySaved((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                onlySaved
                  ? "bg-[#a3e635] text-black font-bold"
                  : "bg-[#121214] text-zinc-300 hover:bg-[#1a1a1e]"
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${onlySaved ? "fill-black" : ""}`} />
              <span>Gemerkt ({activeSavedCount})</span>
            </button>
          )}

          {/* Search input ("/" shortcut) */}
          <div className="relative min-w-[140px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Suchen... (/)"
              className="w-full rounded-full bg-[#121214] py-2 pl-9 pr-8 text-xs text-white placeholder:text-zinc-500 outline-none focus:bg-[#1a1a1e]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-zinc-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <FilterPopover
            label="Sortieren"
            value={sort}
            options={sortOptions}
            onChange={(v) => setSort(v as typeof sort)}
            align="right"
          />

          {hasAnyActiveFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.15] hover:text-white"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </section>

        {/* Saved Shopping List Bar when viewing bookmarks */}
        {onlySaved && activeSavedCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#141417] px-4 py-3 text-xs">
            <span className="text-zinc-300">
              <strong className="text-white">{activeSavedCount} gemerkte Deals</strong>{" "}
              auf deiner Einkaufsliste.
            </span>
            <button
              type="button"
              onClick={copyShoppingList}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#a3e635] px-3.5 py-1.5 font-bold text-black hover:bg-[#bef264]"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              Einkaufsliste kopieren
            </button>
          </div>
        )}

        {fetchingPlz && (
          <p className="text-xs font-medium text-[#a3e635]">
            Lade aktuelle Live-Angebote für PLZ {plz}...
          </p>
        )}

        {/* SECTION 1: HEUTE IM MARKT */}
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Heute im Markt
              <span className="ml-2 font-sans text-xs font-semibold text-zinc-500">
                {todayDeals.length}
              </span>
            </h2>
            <span className="hidden text-xs text-zinc-500 sm:inline">
              Antippen für Preis-Check, Rechner &amp; Filiale
            </span>
          </div>

          {todayDeals.length === 0 ? (
            <div className="rounded-[24px] bg-[#121214] px-6 py-10 text-center">
              <p className="text-base font-bold text-white">
                Heute kein passendes Angebot für diese Filter.
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {upcomingDeals.length > 0
                  ? `Unten stehen bereits ${upcomingDeals.length} Drops ab nächster Woche.`
                  : "Filter zurücksetzen oder ein Laden-Angebot melden."}
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 rounded-full bg-white px-4 py-2 text-xs font-bold text-black hover:bg-[#a3e635]"
              >
                Filter zurücksetzen
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {todayDeals.map((deal) => (
                <DealRow
                  key={deal.id}
                  deal={deal}
                  flavorsMap={flavorsMap}
                  includePfand={includePfand}
                  userPlz={plz}
                  isSaved={savedIds.includes(deal.id)}
                  onToggleSave={toggleSaveDeal}
                  onVote={handleVote}
                />
              ))}
            </div>
          )}
        </section>

        {/* SECTION 2: VORSCHAU */}
        {upcomingDeals.length > 0 && (
          <section>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-display text-lg uppercase tracking-wide text-white">
                Ab nächster Woche
                <span className="ml-2 font-sans text-xs font-semibold text-sky-400">
                  Vorschau · {upcomingDeals.length}
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {upcomingDeals.map((deal) => (
                <DealRow
                  key={deal.id}
                  deal={deal}
                  flavorsMap={flavorsMap}
                  includePfand={includePfand}
                  userPlz={plz}
                  isSaved={savedIds.includes(deal.id)}
                  onToggleSave={toggleSaveDeal}
                  onVote={handleVote}
                />
              ))}
            </div>
          </section>
        )}

        {/* SECTION 3: WEITERE MÄRKTE (WARTELISTE) */}
        {data.forecasts.length > 0 && !onlySaved && (
          <section>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-display text-base uppercase tracking-wide text-zinc-300">
                Weitere Märkte
              </h2>
              <span className="text-xs text-zinc-500">
                Letzte Aktion &amp; Prognose
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {data.forecasts.map((f) => {
                const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${f.retailer.name} ${primaryPlz === "DE" ? "Deutschland" : primaryPlz}`
                )}`;
                return (
                  <div
                    key={f.retailerId}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[#111113] px-3.5 py-3 transition-colors hover:bg-[#161619]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <StoreLogo retailer={f.retailer} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-zinc-100">
                          {f.retailer.name}
                        </div>
                        <p className="truncate text-xs text-zinc-500 tabular-nums">
                          {f.lastSeenText
                            ? `Zuletzt ${f.lastSeenText}`
                            : "Aktuell kein Angebot"}
                        </p>
                        {f.nextForecastText && (
                          <p className="truncate text-[11px] text-zinc-500">
                            {f.nextForecastText}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`${f.retailer.name} in ${primaryPlz}`}
                        className="rounded-full bg-white/[0.06] p-2 text-zinc-400 hover:bg-white/[0.12] hover:text-white"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setReportRetailerId(f.retailerId);
                          setReportOpen(true);
                        }}
                        className="rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-white hover:text-black"
                      >
                        + Melden
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Online 12er-Tray vs. Supermarkt Comparison */}
        <OnlineTrayCard
          bestLocalPerCan={bestOverall?.metrics.effectivePerCan ?? null}
          includePfand={includePfand}
          selectedFlavorName={
            flavorFilter !== "all" ? flavorsMap.get(flavorFilter)?.name : undefined
          }
        />
        </>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-2 pt-6 text-xs text-zinc-600">
          <span>
            MonsterDrop · Auto-Sync aktiv
            {lastSync && (
              <>
                {" "}
                ·{" "}
                <button
                  type="button"
                  onClick={() => setSyncOpen(true)}
                  className="underline hover:text-zinc-300"
                >
                  Stand{" "}
                  {new Date(lastSync.startedAt).toLocaleTimeString("de-DE", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  Uhr
                </button>
              </>
            )}
          </span>
          <span>Quellen: kaufDA, Marktguru, Aktionspreis &amp; Community</span>
        </footer>
      </main>

      {/* Mobile Bottom Thumb Bar (native app feel on phone) */}
      <nav
        aria-label="Schnellfilter"
        className="fixed bottom-3 left-3 right-3 z-40 flex items-center justify-between gap-2 rounded-full bg-[#161619]/95 p-1.5 shadow-2xl ring-1 ring-white/10 backdrop-blur-xl sm:hidden"
      >
        <div className="flex flex-1 items-center gap-1">
          {[
            { id: "all", label: "Alle" },
            { id: "no_app", label: "Ohne App" },
            { id: "with_app", label: "Mit App" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setAppMode(m.id as AppMode)}
              className={`flex-1 rounded-full py-2 text-xs font-bold transition-colors ${
                appMode === m.id
                  ? "bg-white text-black"
                  : "text-zinc-400"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setReportRetailerId(undefined);
            setReportOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1 rounded-full bg-[#a3e635] px-3.5 text-xs font-extrabold text-black"
        >
          <Plus className="h-3.5 w-3.5" />
          Deal
        </button>
      </nav>

      <ReportDealModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        retailers={data.retailers}
        flavors={data.flavors}
        defaultPlz={plz}
        defaultRetailerId={reportRetailerId}
        onCreated={async () => {
          await reloadServerData(plz, false);
          showToast("Angebot veröffentlicht!");
        }}
      />

      <AlertsModal
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        flavors={data.flavors}
        availableApps={availableApps}
        defaultPlz={plz}
      />

      <SyncStatusModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        defaultPlz={plz}
        recentSyncs={data.recentSyncs}
        onSyncComplete={() => reloadServerData(plz, false)}
      />
    </div>
  );
}
