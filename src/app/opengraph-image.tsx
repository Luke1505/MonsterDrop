import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const alt = "MonsterDrop — Monster Energy Angebote mit & ohne Händler-App";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function readFont(fileName: string): Buffer {
  return fs.readFileSync(
    path.join(process.cwd(), "src", "assets", "fonts", fileName),
  );
}

function readSvgDataUri(...segments: string[]): string | null {
  const fullPath = path.join(process.cwd(), "public", ...segments);
  if (!fs.existsSync(fullPath)) return null;
  const raw = fs.readFileSync(fullPath);
  return `data:image/svg+xml;base64,${raw.toString("base64")}`;
}

export default function OpenGraphImage() {
  const jakarta800 = readFont("PlusJakartaSans-ExtraBold.ttf");
  const jakarta700 = readFont("PlusJakartaSans-Bold.ttf");
  const dmSans600 = readFont("DMSans-SemiBold.ttf");
  const jetbrains600 = readFont("JetBrainsMono-SemiBold.ttf");

  const brandIcon = readSvgDataUri("icon.svg");
  const lidlLogo = readSvgDataUri("logos", "lidl.svg");
  const pennyLogo = readSvgDataUri("logos", "penny.svg");
  const reweLogo = readSvgDataUri("logos", "rewe.svg");
  const kauflandLogo = readSvgDataUri("logos", "kaufland.svg");

  const fonts: NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"] = [
    { name: "Plus Jakarta Sans", data: jakarta800, weight: 800, style: "normal" },
    { name: "Plus Jakarta Sans", data: jakarta700, weight: 700, style: "normal" },
    { name: "DM Sans", data: dmSans600, weight: 600, style: "normal" },
    { name: "JetBrains Mono", data: jetbrains600, weight: 600, style: "normal" },
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          padding: "36px",
          gap: "22px",
          backgroundColor: "#060608",
          backgroundImage:
            "radial-gradient(circle at 82% 20%, rgba(163, 230, 53, 0.18) 0%, transparent 48%), radial-gradient(circle at 12% 92%, rgba(163, 230, 53, 0.09) 0%, transparent 46%)",
          fontFamily: "DM Sans, sans-serif",
          color: "#f4f4f6",
        }}
      >
        {/* Left Primary Editorial Bento Card */}
        <div
          style={{
            flex: 1.24,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "38px 42px",
            backgroundColor: "rgba(17, 17, 21, 0.94)",
            border: "1px solid rgba(255, 255, 255, 0.09)",
            borderRadius: "32px",
          }}
        >
          {/* Top Brand + Domain Pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {brandIcon && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={brandIcon}
                  alt="MonsterDrop"
                  width={38}
                  height={38}
                  style={{ width: "38px", height: "38px", borderRadius: "10px" }}
                />
              )}
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  fontFamily: "Plus Jakarta Sans, sans-serif",
                  fontSize: "24px",
                  fontWeight: 800,
                  letterSpacing: "0.02em",
                }}
              >
                <span style={{ color: "#f5f5f7" }}>MONSTER</span>
                <span style={{ color: "#a3e635" }}>DROP</span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                height: "34px",
                padding: "0 16px",
                borderRadius: "999px",
                backgroundColor: "rgba(163, 230, 53, 0.12)",
                border: "1px solid rgba(163, 230, 53, 0.28)",
                fontFamily: "JetBrains Mono, monospace",
                fontSize: "14px",
                fontWeight: 600,
                color: "#d9f99d",
              }}
            >
              <div
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "999px",
                  backgroundColor: "#a3e635",
                }}
              />
              <span>monster.megaluke.de</span>
            </div>
          </div>

          {/* Center Headline + Subcopy + Retailer Bar */}
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontFamily: "Plus Jakarta Sans, sans-serif",
                fontSize: "58px",
                fontWeight: 800,
                letterSpacing: "-0.038em",
                lineHeight: 1.03,
              }}
            >
              <span style={{ color: "#f5f5f7" }}>Jeder Monster-Deal.</span>
              <span style={{ color: "#a3e635" }}>Mit &amp; ohne App.</span>
            </div>

            <div
              style={{
                fontFamily: "Plus Jakarta Sans, sans-serif",
                fontSize: "22px",
                fontWeight: 700,
                letterSpacing: "-0.015em",
                lineHeight: 1.34,
                color: "#a1a1aa",
              }}
            >
              Live-Prospektpreise pro 0,5L Dose für deine PLZ — klar getrennt nach Normalpreis &amp; Supermarkt-App.
            </div>

            {/* Subtle Supported Stores Strip */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 16px",
                borderRadius: "18px",
                backgroundColor: "#0c0c0f",
                border: "1px solid rgba(255, 255, 255, 0.07)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {[
                  { src: reweLogo, bg: "#cc071e", pad: 0 },
                  { src: pennyLogo, bg: "#cd1414", pad: 0 },
                  { src: lidlLogo, bg: "#0050aa", pad: 0 },
                  { src: kauflandLogo, bg: "#ffffff", pad: 1 },
                ].map(
                  (store, idx) =>
                    store.src && (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "30px",
                          height: "30px",
                          padding: `${store.pad}px`,
                          borderRadius: "8px",
                          backgroundColor: store.bg,
                          overflow: "hidden",
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={store.src}
                          alt=""
                          width={30}
                          height={30}
                          style={{
                            width: "30px",
                            height: "30px",
                            objectFit: "contain",
                          }}
                        />
                      </div>
                    ),
                )}
                <span
                  style={{
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "#d4d4d8",
                    marginLeft: "4px",
                  }}
                >
                  REWE · PENNY · Lidl · Kaufland +10
                </span>
              </div>
              <span
                style={{
                  fontFamily: "JetBrains Mono, monospace",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#71717a",
                }}
              >
                DE · LIVE
              </span>
            </div>
          </div>

          {/* Bottom Feature Pills */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "38px",
                padding: "0 18px",
                borderRadius: "999px",
                backgroundColor: "#a3e635",
                color: "#09090b",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              Ohne App vs. Mit App
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "38px",
                padding: "0 16px",
                borderRadius: "999px",
                backgroundColor: "#1b1b21",
                border: "1px solid rgba(255, 255, 255, 0.09)",
                color: "#e4e4e7",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              Filial-Karte
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "38px",
                padding: "0 16px",
                borderRadius: "999px",
                backgroundColor: "#1b1b21",
                border: "1px solid rgba(255, 255, 255, 0.09)",
                color: "#e4e4e7",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              PLZ Auto-Sync
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "38px",
                padding: "0 16px",
                borderRadius: "999px",
                backgroundColor: "#1b1b21",
                border: "1px solid rgba(255, 255, 255, 0.09)",
                color: "#e4e4e7",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              Preisalarm
            </div>
          </div>
        </div>

        {/* Right Live Deal Showcase Column */}
        <div
          style={{
            flex: 0.92,
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          {/* Featured Best Deal Card */}
          <div
            style={{
              flex: 1.18,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "28px 30px",
              backgroundColor: "rgba(17, 17, 21, 0.96)",
              border: "1px solid rgba(163, 230, 53, 0.34)",
              borderRadius: "32px",
              backgroundImage:
                "radial-gradient(circle at 100% 0%, rgba(163, 230, 53, 0.13) 0%, transparent 60%)",
            }}
          >
            {/* Header Row */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  height: "28px",
                  padding: "0 12px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(163, 230, 53, 0.16)",
                  border: "1px solid rgba(163, 230, 53, 0.32)",
                  fontFamily: "JetBrains Mono, monospace",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#a3e635",
                  letterSpacing: "0.04em",
                }}
              >
                OHNE APP · BESTPREIS
              </div>
              <span
                style={{
                  fontFamily: "JetBrains Mono, monospace",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#71717a",
                }}
              >
                0,5L · +0,25 € PFAND
              </span>
            </div>

            {/* Retailer Identity */}
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "56px",
                  height: "56px",
                  borderRadius: "14px",
                  backgroundColor: "#0050aa",
                  overflow: "hidden",
                }}
              >
                {lidlLogo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={lidlLogo}
                    alt="Lidl"
                    width={56}
                    height={56}
                    style={{ width: "56px", height: "56px", objectFit: "cover" }}
                  />
                )}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span
                  style={{
                    fontFamily: "Plus Jakarta Sans, sans-serif",
                    fontSize: "28px",
                    fontWeight: 800,
                    color: "#f5f5f7",
                    letterSpacing: "-0.02em",
                  }}
                >
                  Lidl
                </span>
                <span
                  style={{
                    fontSize: "15px",
                    fontWeight: 600,
                    color: "#a1a1aa",
                  }}
                >
                  Monster Energy · Alle Sorten
                </span>
              </div>
            </div>

            {/* Big Price + Savings */}
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: "16px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  fontFamily: "Plus Jakarta Sans, sans-serif",
                  fontSize: "64px",
                  fontWeight: 800,
                  letterSpacing: "-0.045em",
                  lineHeight: 0.95,
                  color: "#a3e635",
                }}
              >
                0,75 €
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  gap: "6px",
                  paddingBottom: "4px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    height: "28px",
                    padding: "0 12px",
                    borderRadius: "999px",
                    backgroundColor: "#a3e635",
                    color: "#09090b",
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: "14px",
                    fontWeight: 600,
                  }}
                >
                  -53% UVP
                </div>
                <span
                  style={{
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "#71717a",
                  }}
                >
                  statt 1,59 € UVP
                </span>
              </div>
            </div>

            {/* Price Meter Bar */}
            <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: "8px",
                  borderRadius: "999px",
                  backgroundColor: "#222229",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: "88%",
                    height: "100%",
                    borderRadius: "999px",
                    backgroundImage: "linear-gradient(90deg, #65a30d, #a3e635)",
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: "JetBrains Mono, monospace",
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#71717a",
                }}
              >
                <span>DEAL-RATING</span>
                <span style={{ color: "#a3e635" }}>TOP-DEAL · 1,50 €/L</span>
              </div>
            </div>
          </div>

          {/* Bottom Split Comparison Card (App vs Ohne App) */}
          <div
            style={{
              flex: 0.82,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "22px 26px",
              backgroundColor: "rgba(17, 17, 21, 0.94)",
              border: "1px solid rgba(255, 255, 255, 0.09)",
              borderRadius: "32px",
            }}
          >
            {/* Row 1: App-only Deal */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "44px",
                    height: "44px",
                    borderRadius: "12px",
                    backgroundColor: "#cd1414",
                    overflow: "hidden",
                  }}
                >
                  {pennyLogo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pennyLogo}
                      alt="PENNY"
                      width={44}
                      height={44}
                      style={{ width: "44px", height: "44px", objectFit: "cover" }}
                    />
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                  <span
                    style={{
                      fontFamily: "Plus Jakarta Sans, sans-serif",
                      fontSize: "20px",
                      fontWeight: 800,
                      color: "#f5f5f7",
                    }}
                  >
                    PENNY
                  </span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      height: "24px",
                      padding: "0 10px",
                      borderRadius: "999px",
                      backgroundColor: "rgba(251, 191, 36, 0.14)",
                      border: "1px solid rgba(251, 191, 36, 0.32)",
                      fontFamily: "JetBrains Mono, monospace",
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#fcd34d",
                    }}
                  >
                    NUR MIT PENNY APP
                  </div>
                </div>
              </div>

              <span
                style={{
                  fontFamily: "Plus Jakarta Sans, sans-serif",
                  fontSize: "32px",
                  fontWeight: 800,
                  letterSpacing: "-0.03em",
                  color: "#f5f5f7",
                }}
              >
                0,88 €
              </span>
            </div>

            {/* Subtle Divider */}
            <div
              style={{
                width: "100%",
                height: "1px",
                backgroundColor: "rgba(255, 255, 255, 0.08)",
              }}
            />

            {/* Row 2: Without App Deal */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "44px",
                    height: "44px",
                    borderRadius: "12px",
                    backgroundColor: "#cc071e",
                    padding: "4px",
                    overflow: "hidden",
                  }}
                >
                  {reweLogo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={reweLogo}
                      alt="REWE"
                      width={36}
                      height={16}
                      style={{ width: "36px", height: "16px", objectFit: "contain" }}
                    />
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                  <span
                    style={{
                      fontFamily: "Plus Jakarta Sans, sans-serif",
                      fontSize: "20px",
                      fontWeight: 800,
                      color: "#f5f5f7",
                    }}
                  >
                    REWE
                  </span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      height: "24px",
                      padding: "0 10px",
                      borderRadius: "999px",
                      backgroundColor: "rgba(163, 230, 53, 0.14)",
                      border: "1px solid rgba(163, 230, 53, 0.30)",
                      fontFamily: "JetBrains Mono, monospace",
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#bef264",
                    }}
                  >
                    OHNE APP
                  </div>
                </div>
              </div>

              <span
                style={{
                  fontFamily: "Plus Jakarta Sans, sans-serif",
                  fontSize: "32px",
                  fontWeight: 800,
                  letterSpacing: "-0.03em",
                  color: "#a3e635",
                }}
              >
                0,89 €
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts,
    },
  );
}
