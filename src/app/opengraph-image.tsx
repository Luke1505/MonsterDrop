import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const alt = "MonsterDrop — Monster Energy Angebote mit & ohne Supermarkt-App";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function readAsset(...segments: string[]): Buffer {
  return fs.readFileSync(path.join(process.cwd(), "src", "assets", ...segments));
}

export default function OpenGraphImage() {
  const archivoBlack = readAsset("fonts", "ArchivoBlack-Regular.ttf");
  const jakarta700 = readAsset("fonts", "PlusJakartaSans-Bold.ttf");
  const jetbrains600 = readAsset("fonts", "JetBrainsMono-SemiBold.ttf");

  const bgPhoto = `data:image/jpeg;base64,${readAsset("og-cans-studio.jpg").toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          position: "relative",
          display: "flex",
          backgroundColor: "#050505",
          color: "#f5f5f7",
          overflow: "hidden",
        }}
      >
        {/* Full-bleed dark studio product photograph */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={bgPhoto}
          alt=""
          width={1200}
          height={630}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "1200px",
            height: "630px",
            objectFit: "cover",
            objectPosition: "right center",
          }}
        />

        {/* Seamless matte black fade on the left for pure typographic contrast */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "1200px",
            height: "630px",
            display: "flex",
            backgroundImage:
              "linear-gradient(90deg, #050505 0%, rgba(5, 5, 5, 0.96) 34%, rgba(5, 5, 5, 0.45) 52%, rgba(5, 5, 5, 0) 68%)",
          }}
        />

        {/* Clean poster typography — zero UI clutter */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "64px 74px",
          }}
        >
          {/* Top Domain Eyebrow */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontFamily: "JetBrains Mono, monospace",
              fontSize: "15px",
              fontWeight: 600,
              letterSpacing: "0.2em",
              color: "#71717a",
            }}
          >
            MONSTER.MEGALUKE.DE
          </div>

          {/* Center Monumental Brand Wordmark + Tagline */}
          <div style={{ display: "flex", flexDirection: "column", gap: "26px" }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontFamily: "Archivo Black, sans-serif",
                fontSize: "96px",
                fontWeight: 400,
                lineHeight: 0.9,
                letterSpacing: "-0.02em",
              }}
            >
              <span style={{ color: "#f5f5f7" }}>MONSTER</span>
              <span style={{ color: "#a3e635" }}>DROP</span>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                fontFamily: "Plus Jakarta Sans, sans-serif",
                fontSize: "26px",
                fontWeight: 700,
                lineHeight: 1.32,
                letterSpacing: "-0.015em",
                maxWidth: "520px",
              }}
            >
              <span style={{ color: "#e4e4e7" }}>Monster Energy Angebote in DE.</span>
              <span style={{ color: "#8a8a95" }}>Mit &amp; ohne Supermarkt-App.</span>
            </div>
          </div>

          {/* Quiet Bottom Retailer Line */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontFamily: "JetBrains Mono, monospace",
              fontSize: "13px",
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "#63636e",
            }}
          >
            REWE · PENNY · LIDL · KAUFLAND · EDEKA · ALDI · NETTO
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Archivo Black", data: archivoBlack, weight: 400, style: "normal" },
        { name: "Plus Jakarta Sans", data: jakarta700, weight: 700, style: "normal" },
        { name: "JetBrains Mono", data: jetbrains600, weight: 600, style: "normal" },
      ],
    },
  );
}
