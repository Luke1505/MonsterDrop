"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, MapPin, Navigation, RefreshCw } from "lucide-react";
import { formatEuro, formatWeekdayDeDate, getBerlinDateStr } from "@/lib/pricing";
import { StoreLogo } from "./StoreLogo";
import type { EnrichedDealDTO, RetailerDTO } from "./types";

interface NearbyStore {
  id: string;
  name: string;
  retailerId: string;
  lat: number;
  lon: number;
  distanceMeters: number;
  address: string | null;
  openingHours: string | null;
}

interface StoreMapViewProps {
  plz: string;
  deals: EnrichedDealDTO[];
  retailers: RetailerDTO[];
  includePfand: boolean;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}

export function StoreMapView({
  plz,
  deals,
  retailers,
  includePfand,
}: StoreMapViewProps) {
  const [stores, setStores] = useState<NearbyStore[]>([]);
  const [center, setCenter] = useState<{ lat: number; lon: number }>({
    lat: 51.2468,
    lon: 6.7318,
  });
  const [resolvedPlz, setResolvedPlz] = useState(plz);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [onlyWithDeals, setOnlyWithDeals] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);
  const markersLayerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const storeItemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const retailerMap = useMemo(
    () => new Map(retailers.map((r) => [r.id, r])),
    [retailers]
  );

  // Best deal per retailer (prioritize active TODAY deals over upcoming next-week deals)
  const todayStr = getBerlinDateStr(0);
  const bestDealByRetailer = useMemo(() => {
    const map = new Map<string, EnrichedDealDTO>();
    for (const d of deals) {
      const existing = map.get(d.retailerId);
      if (!existing) {
        map.set(d.retailerId, d);
        continue;
      }
      const dToday = d.validFrom <= todayStr;
      const eToday = existing.validFrom <= todayStr;
      if (dToday && !eToday) {
        map.set(d.retailerId, d);
      } else if (
        dToday === eToday &&
        (d.metrics.effectivePerCan ?? 99) < (existing.metrics.effectivePerCan ?? 99)
      ) {
        map.set(d.retailerId, d);
      }
    }
    return map;
  }, [deals, todayStr]);

  // Fetch nearby stores via OpenStreetMap / Overpass cached endpoint
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/stores?plz=${encodeURIComponent(plz)}`);
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "Filialen konnten nicht geladen werden.");
          return;
        }
        setStores(json.stores || []);
        if (json.center) setCenter(json.center);
        setResolvedPlz(json.plz || plz);
      } catch {
        if (!cancelled) setError("Keine Verbindung zu OpenStreetMap.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [plz]);

  const visibleStores = useMemo(() => {
    if (!onlyWithDeals) return stores;
    return stores.filter((s) => bestDealByRetailer.has(s.retailerId));
  }, [stores, onlyWithDeals, bestDealByRetailer]);

  const pfandAdd = includePfand ? 0.25 : 0;

  // Initialize & update Leaflet dark map client-side
  useEffect(() => {
    let active = true;
    async function renderMap() {
      if (!mapContainerRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !mapContainerRef.current) return;

      if (!mapInstanceRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [center.lat, center.lon],
          zoom: 13,
          zoomControl: true,
          attributionControl: true,
        });

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }).addTo(map);

        mapInstanceRef.current = map;
        markersLayerRef.current = L.layerGroup().addTo(map);
      } else {
        mapInstanceRef.current.setView([center.lat, center.lon], 13);
      }

      const layer = markersLayerRef.current;
      if (!layer) return;
      layer.clearLayers();

      // PLZ center dot
      L.circleMarker([center.lat, center.lon], {
        radius: 6,
        color: "#ffffff",
        fillColor: "#a3e635",
        fillOpacity: 1,
        weight: 2,
      })
        .bindTooltip(`PLZ ${resolvedPlz}`, { direction: "top" })
        .addTo(layer);

      for (const store of visibleStores) {
        const deal = bestDealByRetailer.get(store.retailerId);
        const retailer = retailerMap.get(store.retailerId);
        const isSelected = store.id === selectedStoreId;
        const isUpcoming = deal ? deal.validFrom > todayStr : false;

        let badgeHtml = "";
        if (deal && deal.metrics.effectivePerCan != null) {
          const priceStr = formatEuro(deal.metrics.effectivePerCan + pfandAdd);
          const bg = isUpcoming ? "#38bdf8" : "#a3e635";
          const fg = "#050505";
          badgeHtml = `<div class="monster-map-pin-inner" style="background:${bg};color:${fg};font-weight:800;font-size:11px;line-height:1;padding:5px 10px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,0.65);border:${isSelected ? "2px solid #ffffff" : "1.5px solid #050505"};">${retailer?.name || store.name} · ${priceStr}</div>`;
        } else {
          badgeHtml = `<div class="monster-map-pin-inner" style="background:#18181c;color:#e4e4e7;font-weight:700;font-size:10px;line-height:1;padding:4px 8px;border-radius:999px;border:${isSelected ? "2px solid #a3e635" : "1px solid rgba(255,255,255,0.18)"};box-shadow:0 3px 10px rgba(0,0,0,0.55);">${retailer?.name || store.name}</div>`;
        }

        const icon = L.divIcon({
          className: "monster-map-pin",
          html: badgeHtml,
          iconSize: undefined,
          iconAnchor: [0, 0],
        });

        const marker = L.marker([store.lat, store.lon], {
          icon,
          zIndexOffset: deal ? (isSelected ? 1000 : 500) : isSelected ? 400 : 0,
        }).addTo(layer);
        marker.on("click", () => {
          setSelectedStoreId(store.id);
          const el = storeItemRefs.current.get(store.id);
          el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
    }

    void renderMap();
    return () => {
      active = false;
    };
  }, [center, visibleStores, bestDealByRetailer, retailerMap, selectedStoreId, pfandAdd, resolvedPlz, todayStr]);

  // Clean up map on unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  function focusStore(store: NearbyStore) {
    setSelectedStoreId(store.id);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([store.lat, store.lon], 15, { duration: 0.5 });
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg uppercase tracking-wide text-white">
            Filial-Karte rund um {resolvedPlz}
          </h2>
          <p className="text-xs text-zinc-400">
            Echte Supermärkte im 4,8 km Umkreis (OpenStreetMap) · Grün = heute im Angebot, Blau = ab nächster Woche
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOnlyWithDeals((v) => !v)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            onlyWithDeals
              ? "bg-[#a3e635] text-black font-bold"
              : "bg-[#121214] text-zinc-300 hover:bg-[#1a1a1e]"
          }`}
        >
          {onlyWithDeals ? "Nur Märkte mit Deal ✓" : "Nur Märkte mit Deal"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Dark Map */}
        <div className="relative h-[380px] overflow-hidden rounded-[24px] bg-[#121214] lg:col-span-7 lg:h-[500px]">
          <div ref={mapContainerRef} className="h-full w-full z-10" />
          {loading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 text-xs font-semibold text-zinc-200 backdrop-blur-xs">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin text-[#a3e635]" />
              Lade Filialen rund um PLZ {resolvedPlz}...
            </div>
          )}
          {error && !loading && (
            <div className="absolute inset-x-4 bottom-4 z-20 rounded-xl bg-red-500/20 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}
        </div>

        {/* Scrollable Store List */}
        <div className="max-h-[500px] space-y-2 overflow-y-auto rounded-[24px] bg-[#121214] p-3 lg:col-span-5">
          <div className="flex items-center justify-between px-2 pb-1 text-xs text-zinc-400">
            <span>{visibleStores.length} Filialen gefunden</span>
            <span>Sortiert nach Entfernung</span>
          </div>

          {!loading && visibleStores.length === 0 ? (
            <p className="rounded-2xl bg-[#18181c] p-6 text-center text-xs text-zinc-400">
              Keine passenden Filialen im Umkreis gefunden. Schalte ggf. den Deal-Filter aus.
            </p>
          ) : (
            visibleStores.map((store) => {
              const retailer = retailerMap.get(store.retailerId);
              const deal = bestDealByRetailer.get(store.retailerId);
              const selected = store.id === selectedStoreId;
              const isUpcoming = deal ? deal.validFrom > todayStr : false;
              const routeUrl = `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lon}`;

              return (
                <div
                  key={store.id}
                  ref={(node) => {
                    if (node) storeItemRefs.current.set(store.id, node);
                    else storeItemRefs.current.delete(store.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onClick={() => focusStore(store)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      focusStore(store);
                    }
                  }}
                  className={`cursor-pointer rounded-2xl p-3 transition-colors ${
                    selected
                      ? "bg-[#1e1e24] ring-1 ring-[#a3e635]/60"
                      : "bg-[#17171a] hover:bg-[#1c1c21]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {retailer && <StoreLogo retailer={retailer} size="sm" />}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">
                          {store.name}
                        </div>
                        {store.address && (
                          <div className="truncate text-[11px] text-zinc-400">
                            {store.address}
                          </div>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                          <span className="inline-flex items-center gap-1 text-zinc-300 tabular-nums">
                            <MapPin className="h-3 w-3 text-[#a3e635]" />
                            {formatDistance(store.distanceMeters)}
                          </span>
                          {store.openingHours && (
                            <span className="inline-flex items-center gap-1 truncate max-w-[170px]">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span className="truncate">{store.openingHours}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
                      {deal && deal.metrics.effectivePerCan != null ? (
                        <div>
                          <div
                            className={`font-display text-lg leading-none tabular-nums ${
                              isUpcoming ? "text-sky-400" : "text-[#a3e635]"
                            }`}
                          >
                            {formatEuro(deal.metrics.effectivePerCan + pfandAdd)}
                          </div>
                          <div className="mt-0.5 text-[10px] text-zinc-400">
                            {isUpcoming
                              ? `ab ${formatWeekdayDeDate(deal.validFrom)}`
                              : deal.requiresApp
                                ? deal.appName || "App"
                                : "heute"}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-zinc-500">Kein Deal</span>
                      )}

                      <a
                        href={routeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1 text-[10px] font-semibold text-zinc-200 hover:bg-white hover:text-black"
                      >
                        <Navigation className="h-2.5 w-2.5" />
                        Route
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
