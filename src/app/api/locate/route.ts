import { NextRequest, NextResponse } from "next/server";

/**
 * Reverse-geocodes browser coordinates to a German 5-digit PLZ via OpenStreetMap Nominatim.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") || "");
  const lon = parseFloat(searchParams.get("lon") || "");

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: "Ungültige Koordinaten" }, { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "MonsterDrop/1.0 (https://monsterdrop.de)",
        "Accept-Language": "de",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Standort konnte nicht aufgelöst werden" },
        { status: 502 }
      );
    }

    const json = (await res.json()) as {
      address?: {
        postcode?: string;
        city?: string;
        town?: string;
        village?: string;
        suburb?: string;
        country_code?: string;
      };
    };

    const addr = json.address || {};
    const plz = addr.postcode?.trim() || "";
    if (!/^\d{5}$/.test(plz)) {
      return NextResponse.json(
        { error: "Keine deutsche 5-stellige PLZ gefunden" },
        { status: 404 }
      );
    }

    const city = addr.city || addr.town || addr.village || "";
    const label = [city, addr.suburb].filter(Boolean).join("-");
    return NextResponse.json({ plz, label: label || plz });
  } catch {
    return NextResponse.json(
      { error: "Zeitüberschreitung bei Standortermittlung" },
      { status: 504 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
