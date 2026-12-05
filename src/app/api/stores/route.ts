import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { nearbyStoresCache } from "@/db/schema";
import { detectRetailerId } from "@/lib/scrapers/parser";
import { eq } from "drizzle-orm";

export interface NearbyStoreDTO {
  id: string;
  name: string;
  retailerId: string;
  lat: number;
  lon: number;
  distanceMeters: number;
  address: string | null;
  openingHours: string | null;
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const KNOWN_COORDS: Record<string, { lat: number; lon: number }> = {
  "40547": { lat: 51.2468, lon: 6.7318 },
  "40549": { lat: 51.2277, lon: 6.7276 },
  "40545": { lat: 51.2339, lon: 6.7536 },
  "40210": { lat: 51.2233, lon: 6.7876 },
  "50667": { lat: 50.9383, lon: 6.9565 },
  "10115": { lat: 52.5323, lon: 13.3846 },
  "80331": { lat: 48.1372, lon: 11.5755 },
  "20095": { lat: 53.5511, lon: 9.9985 },
  "60311": { lat: 50.1109, lon: 8.6821 },
};

async function geocodePlz(
  plz: string
): Promise<{ lat: number; lon: number } | null> {
  if (KNOWN_COORDS[plz]) return KNOWN_COORDS[plz];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(
      plz
    )}&country=Germany&format=json&limit=1`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "MonsterDrop/1.0 (https://github.com/monsterdrop)",
        "Accept-Language": "de",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const arr = (await res.json()) as Array<{ lat?: string; lon?: string }>;
    const first = arr[0];
    if (!first?.lat || !first?.lon) return null;
    return { lat: parseFloat(first.lat), lon: parseFloat(first.lon) };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

interface NominatimPlace {
  osm_id?: number;
  place_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: {
    road?: string;
    house_number?: string;
    postcode?: string;
    city?: string;
    town?: string;
    village?: string;
  };
  extratags?: {
    opening_hours?: string;
    brand?: string;
  };
}

const SLEEP = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchNominatimStores(
  lat: number,
  lon: number
): Promise<NearbyStoreDTO[]> {
  // ~4km viewbox around PLZ center (left,top,right,bottom)
  const dLat = 0.036;
  const dLon = 0.056;
  const viewbox = `${(lon - dLon).toFixed(4)},${(lat + dLat).toFixed(4)},${(lon + dLon).toFixed(4)},${(lat - dLat).toFixed(4)}`;

  const queries = [
    { q: "supermarket", limit: 40 },
    { q: "Lidl", limit: 10 },
    { q: "Penny", limit: 10 },
    { q: "REWE", limit: 10 },
    { q: "Aldi", limit: 10 },
    { q: "EDEKA", limit: 10 },
    { q: "Müller", limit: 8 },
    { q: "trinkgut", limit: 8 },
  ];

  const stores: NearbyStoreDTO[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < queries.length; i++) {
    const item = queries[i];
    if (i > 0) await SLEEP(320);

    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      item.q
    )}&format=json&addressdetails=1&extratags=1&bounded=1&viewbox=${viewbox}&limit=${item.limit}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "MonsterDrop/1.0 (https://monsterdrop.de)",
          "Accept-Language": "de",
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) continue;

      const arr = (await res.json()) as NominatimPlace[];
      for (const p of arr) {
        if (!p.lat || !p.lon) continue;
        const sLat = parseFloat(p.lat);
        const sLon = parseFloat(p.lon);
        const rawName = p.name || p.extratags?.brand || "";
        if (!rawName) continue;

        const retailerId = detectRetailerId(rawName);
        if (retailerId === "other") continue;

        const dist = haversineMeters(lat, lon, sLat, sLon);
        if (dist > 4800) continue;

        const dedupeKey = `${retailerId}:${Math.round(sLat * 1000)}:${Math.round(sLon * 1000)}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        const addr = p.address || {};
        const street = [addr.road, addr.house_number].filter(Boolean).join(" ");
        const city = addr.city || addr.town || addr.village || "";
        const cityPart = [addr.postcode, city].filter(Boolean).join(" ");
        const address = [street, cityPart].filter(Boolean).join(", ") || null;

        stores.push({
          id: `osm-${p.osm_id ?? p.place_id ?? dedupeKey}`,
          name: rawName,
          retailerId,
          lat: sLat,
          lon: sLon,
          distanceMeters: dist,
          address,
          openingHours: p.extratags?.opening_hours || null,
        });
      }
    } catch {
      clearTimeout(timeout);
    }
  }

  stores.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return stores.slice(0, 45);
}

export async function GET(req: NextRequest) {
  await ensureDbReady();
  const { searchParams } = new URL(req.url);
  const rawPlz = searchParams.get("plz") || "40547";
  const firstPlz =
    rawPlz
      .split(/[,\s]+/)
      .map((p) => p.trim())
      .find((p) => /^\d{5}$/.test(p)) || "40547";

  const cached = await db
    .select()
    .from(nearbyStoresCache)
    .where(eq(nearbyStoresCache.plz, firstPlz));

  const ttlMs = 24 * 60 * 60_000;
  if (cached[0]) {
    const age = Date.now() - Date.parse(cached[0].fetchedAt);
    const parsed = JSON.parse(cached[0].storesJson) as NearbyStoreDTO[];
    if (age < ttlMs && parsed.length > 0) {
      return NextResponse.json({
        plz: firstPlz,
        center: { lat: cached[0].centerLat, lon: cached[0].centerLon },
        stores: parsed,
        cached: true,
      });
    }
  }

  const center = await geocodePlz(firstPlz);
  if (!center) {
    return NextResponse.json(
      { error: `PLZ ${firstPlz} konnte nicht gefunden werden.` },
      { status: 404 }
    );
  }

  const stores = await fetchNominatimStores(center.lat, center.lon);

  if (stores.length > 0) {
    const now = new Date().toISOString();
    await db
      .insert(nearbyStoresCache)
      .values({
        plz: firstPlz,
        centerLat: center.lat,
        centerLon: center.lon,
        storesJson: JSON.stringify(stores),
        fetchedAt: now,
      })
      .onConflictDoUpdate({
        target: nearbyStoresCache.plz,
        set: {
          centerLat: center.lat,
          centerLon: center.lon,
          storesJson: JSON.stringify(stores),
          fetchedAt: now,
        },
      });
  } else if (cached[0]) {
    return NextResponse.json({
      plz: firstPlz,
      center: { lat: cached[0].centerLat, lon: cached[0].centerLon },
      stores: JSON.parse(cached[0].storesJson) as NearbyStoreDTO[],
      cached: true,
    });
  }

  return NextResponse.json({
    plz: firstPlz,
    center,
    stores,
    cached: false,
  });
}
