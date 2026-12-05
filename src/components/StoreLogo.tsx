"use client";

import type { RetailerDTO } from "./types";

interface StoreLogoProps {
  retailer: RetailerDTO;
  size?: "sm" | "md" | "lg";
}

/**
 * Crisp, authentic local SVG brand marks for German supermarkets & drugstores.
 * Zero external CDN dependencies, instant 0ms render, works offline in PWA.
 */
export function StoreLogo({ retailer, size = "md" }: StoreLogoProps) {
  const box =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
        ? "h-12 w-12 rounded-2xl"
        : "h-10 w-10 rounded-xl";

  switch (retailer.id) {
    case "rewe":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#CC071E" />
            <text
              x="32"
              y="39"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, Impact, sans-serif"
              fontWeight="900"
              fontSize="18"
              letterSpacing="-0.5"
            >
              REWE
            </text>
          </svg>
        </span>
      );

    case "penny":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#CD1719" />
            <rect x="4" y="4" width="56" height="56" rx="6" fill="none" stroke="#FFE600" strokeWidth="2.5" />
            <text
              x="32"
              y="38"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="14.5"
              letterSpacing="-0.4"
            >
              PENNY.
            </text>
          </svg>
        </span>
      );

    case "lidl":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#0050AA" />
            <rect x="3" y="3" width="58" height="58" fill="none" stroke="#FFF000" strokeWidth="3" />
            <circle cx="32" cy="32" r="23" fill="#FFF000" stroke="#E60A14" strokeWidth="3" />
            <text
              x="32"
              y="39"
              textAnchor="middle"
              fill="#0050AA"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="19"
              letterSpacing="-0.8"
            >
              Lidl
            </text>
          </svg>
        </span>
      );

    case "kaufland":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#E10915" />
            <rect x="8" y="8" width="48" height="48" fill="none" stroke="#FFFFFF" strokeWidth="3" />
            <rect x="14" y="14" width="16" height="16" fill="#FFFFFF" />
            <rect x="14" y="34" width="16" height="16" fill="#FFFFFF" />
            <polygon points="34,14 50,14 34,30" fill="#FFFFFF" />
            <polygon points="34,34 50,50 34,50" fill="#FFFFFF" />
          </svg>
        </span>
      );

    case "edeka":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#005AA0" />
            <rect x="6" y="6" width="52" height="52" rx="4" fill="#FFE600" />
            <text
              x="32"
              y="40"
              textAnchor="middle"
              fill="#005AA0"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="26"
            >
              E
            </text>
            <text
              x="32"
              y="52"
              textAnchor="middle"
              fill="#005AA0"
              fontFamily="Arial, sans-serif"
              fontWeight="800"
              fontSize="9"
              letterSpacing="0.8"
            >
              EDEKA
            </text>
          </svg>
        </span>
      );

    case "netto":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#FFE600" />
            <text
              x="32"
              y="38"
              textAnchor="middle"
              fill="#E30613"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="18"
              letterSpacing="-0.6"
            >
              Netto
            </text>
            <rect x="8" y="45" width="48" height="4" fill="#E30613" />
          </svg>
        </span>
      );

    case "aldi-sued":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#002F87" />
            <rect x="4" y="4" width="56" height="56" rx="5" fill="none" stroke="#FF8200" strokeWidth="3.5" />
            <path d="M16 40 L26 16 L34 16 L24 40 Z" fill="#00B5E2" />
            <path d="M27 40 L37 16 L45 16 L35 40 Z" fill="#FFFFFF" />
            <text
              x="32"
              y="53"
              textAnchor="middle"
              fill="#FFE600"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="10"
              letterSpacing="0.6"
            >
              ALDI SÜD
            </text>
          </svg>
        </span>
      );

    case "aldi-nord":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#00469B" />
            <rect x="4" y="4" width="56" height="56" rx="5" fill="none" stroke="#38BDF8" strokeWidth="3" />
            <text
              x="32"
              y="36"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="20"
            >
              ALDI
            </text>
            <text
              x="32"
              y="50"
              textAnchor="middle"
              fill="#7DD3FC"
              fontFamily="Arial, sans-serif"
              fontWeight="800"
              fontSize="9.5"
              letterSpacing="1"
            >
              NORD
            </text>
          </svg>
        </span>
      );

    case "mueller":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#FF6600" />
            <circle cx="32" cy="22" r="8" fill="#FFFFFF" />
            <circle cx="32" cy="22" r="3.5" fill="#FF6600" />
            <text
              x="32"
              y="49"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="14.5"
            >
              Müller
            </text>
          </svg>
        </span>
      );

    case "rossmann":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#C40E20" />
            <circle cx="32" cy="32" r="21" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
            <text
              x="32"
              y="39"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Georgia, serif"
              fontWeight="900"
              fontSize="24"
            >
              R
            </text>
          </svg>
        </span>
      );

    case "trinkgut":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#0066B3" />
            <path d="M0 44 Q16 36 32 44 T64 44 L64 64 L0 64 Z" fill="#004A85" />
            <text
              x="32"
              y="37"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="13"
              letterSpacing="-0.3"
            >
              trinkgut
            </text>
          </svg>
        </span>
      );

    case "norma":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#F39200" />
            <rect x="4" y="20" width="56" height="24" fill="#E30613" />
            <text
              x="32"
              y="37"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="14"
            >
              NORMA
            </text>
          </svg>
        </span>
      );

    case "hit":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#D71920" />
            <text
              x="32"
              y="41"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="24"
            >
              HIT
            </text>
          </svg>
        </span>
      );

    case "action":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#0047AB" />
            <text
              x="32"
              y="37"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="14.5"
            >
              ACTION
            </text>
            <rect x="10" y="43" width="44" height="4" fill="#38BDF8" />
          </svg>
        </span>
      );

    case "globus":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#EA6A0A" />
            <circle cx="32" cy="24" r="10" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
            <text
              x="32"
              y="50"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="13"
            >
              Globus
            </text>
          </svg>
        </span>
      );

    case "getraenke-quelle":
    case "getraenke-hoffmann":
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill={retailer.color || "#005596"} />
            <text
              x="32"
              y="30"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize="18"
            >
              {retailer.id === "getraenke-quelle" ? "GQ" : "GH"}
            </text>
            <text
              x="32"
              y="46"
              textAnchor="middle"
              fill="#E4E4E7"
              fontFamily="Arial, sans-serif"
              fontWeight="700"
              fontSize="8.5"
            >
              GETRÄNKE
            </text>
          </svg>
        </span>
      );

    case "jawoll":
    case "zimmermann":
    case "combi":
    default: {
      const short =
        retailer.name.length <= 7
          ? retailer.name.toUpperCase()
          : retailer.name.slice(0, 2).toUpperCase();
      return (
        <span className={`inline-flex shrink-0 overflow-hidden shadow-sm ${box}`} aria-hidden="true">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill={retailer.color || "#27272a"} />
            <text
              x="32"
              y="38"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Arial Black, sans-serif"
              fontWeight="900"
              fontSize={short.length > 4 ? "12" : "19"}
            >
              {short}
            </text>
          </svg>
        </span>
      );
    }
  }
}
