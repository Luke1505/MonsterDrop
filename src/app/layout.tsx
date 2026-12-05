import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegistrar } from "@/components/PwaRegistrar";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "MonsterDrop — Monster Energy Angebote mit & ohne Händler-App",
  description:
    "Aktuelle Monster Energy Angebote bei REWE, PENNY, Lidl, Kaufland, EDEKA, Netto, ALDI & trinkgut — klar getrennt nach Preis mit und ohne Supermarkt-App.",
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: siteUrl,
    siteName: "MonsterDrop",
    title: "MonsterDrop — Wo ist Monster Energy gerade im Angebot?",
    description:
      "Live-Preisvergleich für Monster Energy in Deutschland (REWE, PENNY, Lidl, Kaufland, EDEKA, Netto & mehr) — mit und ohne Supermarkt-App.",
  },
  twitter: {
    card: "summary_large_image",
    title: "MonsterDrop — Monster Energy Angebote DE",
    description:
      "Live Monster Energy Preise pro Dose mit & ohne Händler-App für deine PLZ.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MonsterDrop",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#050505",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Space+Grotesk:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#050505] text-[#f5f5f7] antialiased selection:bg-[#a3e635] selection:text-black">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
