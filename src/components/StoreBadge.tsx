"use client";

import type { RetailerDTO } from "./types";

const STORE_STYLES: Record<
  string,
  { abbr: string; bg: string; text: string; ring?: string }
> = {
  lidl: { abbr: "LI", bg: "#0050AA", text: "#FFF000", ring: "#FFF000" },
  penny: { abbr: "PE", bg: "#CD1719", text: "#FFFFFF" },
  rewe: { abbr: "RW", bg: "#CC071E", text: "#FFFFFF" },
  kaufland: { abbr: "KL", bg: "#E10915", text: "#FFFFFF" },
  edeka: { abbr: "ED", bg: "#005AA0", text: "#FFE600", ring: "#FFE600" },
  netto: { abbr: "NE", bg: "#FFE600", text: "#E30613" },
  "aldi-sued": { abbr: "AS", bg: "#003087", text: "#FFFFFF", ring: "#FF8C00" },
  "aldi-nord": { abbr: "AN", bg: "#00469B", text: "#FFFFFF", ring: "#38BDF8" },
  rossmann: { abbr: "RO", bg: "#C40E20", text: "#FFFFFF" },
  norma: { abbr: "NO", bg: "#F39200", text: "#111111" },
  mueller: { abbr: "MÜ", bg: "#FF6600", text: "#FFFFFF" },
  trinkgut: { abbr: "TG", bg: "#0066B3", text: "#FFFFFF" },
  "getraenke-quelle": { abbr: "GQ", bg: "#005596", text: "#FFFFFF" },
  "getraenke-hoffmann": { abbr: "GH", bg: "#E2001A", text: "#FFFFFF" },
  hit: { abbr: "HI", bg: "#D71920", text: "#FFFFFF" },
  globus: { abbr: "GL", bg: "#EA6A0A", text: "#FFFFFF" },
  action: { abbr: "AC", bg: "#0047AB", text: "#FFFFFF" },
  jawoll: { abbr: "JA", bg: "#D6001C", text: "#FFFFFF" },
  zimmermann: { abbr: "ZI", bg: "#B91C1C", text: "#FFFFFF" },
  combi: { abbr: "CO", bg: "#E30613", text: "#FFFFFF" },
};

export function StoreBadge({
  retailer,
  size = "md",
}: {
  retailer: RetailerDTO;
  size?: "sm" | "md";
}) {
  const style = STORE_STYLES[retailer.id] ?? {
    abbr: retailer.name.slice(0, 2).toUpperCase(),
    bg: retailer.color || "#27272a",
    text: "#FFFFFF",
  };

  const dims =
    size === "sm"
      ? "h-7 w-7 rounded-lg text-[10px]"
      : "h-9 w-9 rounded-xl text-xs";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight select-none ${dims}`}
      style={{
        backgroundColor: style.bg,
        color: style.text,
        boxShadow: style.ring ? `inset 0 0 0 1.5px ${style.ring}` : undefined,
      }}
    >
      {style.abbr}
    </span>
  );
}
