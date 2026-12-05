import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "MonsterDrop — Live Monster Energy Angebote mit & ohne Händler-App";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#050505",
          color: "#f5f5f7",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", fontSize: 34, fontWeight: 900, letterSpacing: "0.04em" }}>
            <span>MONSTER</span>
            <span style={{ color: "#a3e635" }}>DROP</span>
          </div>
          <div
            style={{
              backgroundColor: "#141417",
              color: "#a3e635",
              padding: "10px 22px",
              borderRadius: 999,
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            LIVE PROSPEKT-TRACKER · DE
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 78, fontWeight: 900, lineHeight: 1.02, letterSpacing: "-0.03em" }}>
            Wo ist Monster Energy gerade im Angebot?
          </div>
          <div style={{ fontSize: 30, color: "#a1a1aa", lineHeight: 1.35 }}>
            REWE · PENNY · Lidl · Kaufland · EDEKA · Netto · ALDI — klar getrennt nach Preis mit &amp; ohne Supermarkt-App.
          </div>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          {["Ohne App vs. Mit App", "PLZ Auto-Sync", "Vorrat-Rechner", "Preisalarm"].map(
            (pill) => (
              <div
                key={pill}
                style={{
                  backgroundColor: "#141417",
                  color: "#e4e4e7",
                  padding: "12px 22px",
                  borderRadius: 999,
                  fontSize: 20,
                  fontWeight: 600,
                }}
              >
                {pill}
              </div>
            )
          )}
        </div>
      </div>
    ),
    size
  );
}
