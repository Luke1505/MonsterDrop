"use client";

import type { RetailerDTO } from "./types";

interface StoreLogoProps {
  retailer: RetailerDTO;
  size?: "sm" | "md" | "lg";
}

// Local official SVG brand logos stored in /public/logos/
const LOGO_FILES: Record<string, { src: string; bg?: string; pad?: string }> = {
  rewe: { src: "/logos/rewe.svg", bg: "#FFFFFF", pad: "p-1" },
  penny: { src: "/logos/penny.svg", bg: "#CD1719", pad: "p-1" },
  lidl: { src: "/logos/lidl.svg", bg: "#FFFFFF", pad: "p-0.5" },
  kaufland: { src: "/logos/kaufland.svg", bg: "#FFFFFF", pad: "p-1" },
  edeka: { src: "/logos/edeka.svg", bg: "#FFFFFF", pad: "p-1" },
  netto: { src: "/logos/netto.svg", bg: "#FFE600", pad: "p-1" },
  "aldi-sued": { src: "/logos/aldi-sued.svg", bg: "#FFFFFF", pad: "p-0.5" },
  "aldi-nord": { src: "/logos/aldi-nord.svg", bg: "#FFFFFF", pad: "p-0.5" },
  mueller: { src: "/logos/mueller.svg", bg: "#FFFFFF", pad: "p-1" },
  rossmann: { src: "/logos/rossmann.svg", bg: "#FFFFFF", pad: "p-1" },
  norma: { src: "/logos/norma.svg", bg: "#FFFFFF", pad: "p-1" },
  globus: { src: "/logos/globus.svg", bg: "#FFFFFF", pad: "p-1" },
  action: { src: "/logos/action.svg", bg: "#FFFFFF", pad: "p-1" },
  trinkgut: { src: "/logos/trinkgut.svg", bg: "#FFFFFF", pad: "p-1" },
};

export function StoreLogo({ retailer, size = "md" }: StoreLogoProps) {
  const logo = LOGO_FILES[retailer.id];

  const box =
    size === "sm"
      ? "h-8 w-10 rounded-lg"
      : size === "lg"
        ? "h-12 w-14 rounded-2xl"
        : "h-10 w-12 rounded-xl";

  if (logo) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden shadow-xs ring-1 ring-black/10 ${box} ${logo.pad || "p-1"}`}
        style={{ backgroundColor: logo.bg || "#FFFFFF" }}
      >
        <img
          src={logo.src}
          alt={retailer.name}
          loading="lazy"
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  // Clean typographic fallback for regional chains without an SVG file
  const short =
    retailer.name.length <= 6
      ? retailer.name.toUpperCase()
      : retailer.name
          .split(/[\s-]+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 3)
          .toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight text-white shadow-xs ${box} ${
        size === "sm" ? "text-[10px]" : "text-xs"
      }`}
      style={{ backgroundColor: retailer.color || "#27272a" }}
    >
      {short}
    </span>
  );
}
