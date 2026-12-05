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

// Fast built-in coordinates for common German PLZs (avoids extra Nominatim latency)
const KNOWN_COORDS: Record<string, { lat: number; lon: number }> = {
  "40547": { lat: 51.2468, lon: 6.7318 }, // Düsseldorf-Lörick / Niederkassel
  "40549": { lat: 51.2277, lon: 6.7276 }, // Düsseldorf-Heerdt / Oberkassel
  "40210": { lat: 51.2233, lon: 6.7876 }, // Düsseldorf-Mitte
  "50667": { lat: 50.9383, lon: 6.9565 }, // Köln
  "10115": { lat: 52.5323, lon: 13.3846 }, // Berlin-Mitte
  "80331": { lat: 48.1372, lon: 11.5755 }, // München
  "20095": { lat: 53.5511, lon: 9.9985 }, // Hamburg
  "60311": { lat: 50.1109, lon: 8.6821 }, // Frankfurt
};

async function geocodePlz(plz: string): Promise<{ lat: number; lon: number } | null> {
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

interface OverpassElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

async function fetchOverpassStores(
  lat: number,
  lon: number,
  radiusMeters = 3200
): Promise<NearbyStoreDTO[]> {
  const query = `[out:json][timeout:12];
(
  node["shop"~"supermarket|discount|beverages|chemist"](around:${radiusMeters},${lat},${lon});
  way["shop"~"supermarket|discount|beverages|chemist"](around:${radiusMeters},${lat},${lon});
);
out center tags 120;`;

  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];

  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "MonsterDrop/1.0",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) continue;

      const json = (await res.json()) as { elements?: OverpassElement[] };
      const elements = json.elements || [];
      const stores: NearbyStoreDTO[] = [];
      const seen = new Set<string>();

      for (const el of elements) {
        const sLat = el.lat ?? el.center?.lat;
        const sLon = el.lon ?? el.center?.lon;
        if (sLat == null || sLon == null) continue;

        const tags = el.tags || {};
        const rawName = tags.brand || tags.name || tags.operator || "";
        if (!rawName) continue;

        const retailerId = detectRetailerId(rawName);
        if (retailerId === "other") continue;

        const street = [tags["addr:street"], tags["addr:housenumber"]]
          .filter(Boolean)
          .join(" ");
        const cityPart = [tags["addr:postcode"], tags["addr:city"]]
          .filter(Boolean)
          .join(" ");
        const address = [street, cityPart].filter(Boolean).join(", ") || null;

        const dedupeKey = `${retailerId}:${Math.round(sLat * 1000)}:${Math.round(sLon * 1000)}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        stores.push({
          id: `osm-${el.id}`,
          name: tags.name || rawName,
          retailerId,
          lat: sLat,
          lon: sLon,
          distanceMeters: haversineMeters(lat, lon, sLat, sLon),
          address,
          openingHours: tags.opening_hours || null,
        });
      }

      stores.sort((a, b) => a.distanceMeters - b.distanceMeters);
      return stores.slice(0, 45);
    } catch {
      // try next Overpass mirror
    } finally {
      clearTimeout(timeout);
    }
  }

  return [];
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

  // Check 24-hour SQLite cache first
  const cached = await db
    .select()
    .from(nearbyStoresCache)
    .where(eq(nearbyStoresCache.plz, firstPlz));

  const ttlMs = 24 * 60 * 60_000;
  if (cached[0]) {
    const age = Date.now() - Date.parse(cached[0].fetchedAt);
    if (age < ttlMs) {
      return NextResponse.json({
        plz: firstPlz,
        center: { lat: cached[0].centerLat, lon: cached[0].centerLon },
        stores: JSON.parse(cached[0].storesJson) as NearbyStoreDTO[],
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

  const stores = await fetchOverpassStores(center.lat, center.lon);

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
    // Fallback to stale cache if Overpass is momentarily busy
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
