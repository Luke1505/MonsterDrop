# MonsterDrop

Real-time German supermarket deal tracker & PWA for **Monster Energy** — clearly separating **in-store sale prices without an app** from **retailer-app prices** (`REWE App`, `PENNY App`, `Lidl Plus`, `Kaufland Card`, `EDEKA App`, `Netto App`, `ROSSMANN App`).

Built with **Next.js 15 (App Router)**, **TypeScript**, **SQLite + Drizzle ORM (`@libsql/client`)**, **Tailwind CSS v4**, and a **self-refreshing multi-source scraper + alert engine** packaged as a self-updating Docker stack.

---

## Features

- **Without App vs. With App Price Split**
  - Filter instantly between **Alle**, **Ohne App**, and **Mit App**, or check which retailer apps you actually have installed under **Meine Apps** to calculate your personal best price per can.
  - Detects explicit loyalty requirements (e.g., *"Nur mit PENNY App"*, *"Mit Lidl Plus"*) as well as dual pricing.
- **Multi-Source Live Ingestion & Smart Deduplication**
  - Pulls live German brochure offers from **kaufDA**, **Marktguru** (regional by 5-digit PLZ), and **Aktionspreis** (0.5 L + 553 ml Mega + historical market forecasts for retailers currently without an active sale).
  - Deduplicates cross-source overlaps and merges normal + app-exclusive rows for the same retailer and week into a single clean entry.
- **Zero-Touch PLZ Auto-Sync & Self-Refreshing Server**
  - Enter any German postal code (or multiple, e.g. `40547, 40549`) — new or stale PLZs sync live on demand, are stored in `tracked_plzs`, and stay refreshed automatically via the built-in Node background scheduler (`src/instrumentation.ts`).
  - Automatic ALDI Nord vs. ALDI SÜD regional matching.
- **Built for Real Shopping**
  - Separates **Heute im Markt** from **Ab nächster Woche (Vorschau)** with an automatic *"Warten lohnt sich"* savings hint.
  - Expandable **Vorrat-Rechner** (`1× / 4× / 6× / 10× / 12× / 24×` cans → goods + `0,25 €` Einwegpfand + savings vs. UVP), 1-click Google Maps store finder for your PLZ, brochure preview, and Web Share.
- **Community Reporting & Multi-Channel Price Alerts**
  - Report unadvertised in-store deals (`+ Deal`), confirm availability, or flag expired offers.
  - Trigger automatic price-drop notifications via **Discord Webhook**, **Telegram Bot**, **Browser Push**, or **Email (Resend)**.
- **Installable PWA + Production Hardening**
  - Offline shell caching (`manifest.json` + `sw.js`), sliding-window API rate limiting, security headers, dynamic OpenGraph card, `/api/health`, `robots.txt`, and `sitemap.xml`.

---

## Architecture

```mermaid
flowchart LR
  User["Browser / PWA"] --> Next["Next.js App Router + API"]
  Next --> DB[("SQLite (Drizzle + libSQL)")]
  Scheduler["Background Auto-Sync\n(instrumentation.ts)"] --> Sync["Sync Engine + Parser"]
  Next -- "On-demand stale PLZ" --> Sync
  Sync --> KD["kaufDA (__NEXT_DATA__)"]
  Sync --> MG["Marktguru (PLZ API)"]
  Sync --> AP["Aktionspreis (HTML + Forecasts)"]
  Sync --> DB
  Sync --> Alerts["Alert Dispatcher\n(Discord / Telegram / Email / Push)"]
```

---

## Quick Start (Local Development)

```bash
pnpm install
pnpm sync 40547,40549   # optional: pre-populate live deals (also auto-runs on boot)
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start Next.js dev server (Turbopack) |
| `pnpm build` | Build standalone production bundle |
| `pnpm test` | Run unit tests (pricing, PLZ regions, German NLP parser) |
| `pnpm sync [PLZ]` | Sync live deals for a PLZ (or all tracked PLZs if omitted) |

---

## Self-Updating Production Deployment (Docker + GHCR + Watchtower)

Every push to `main` runs **GitHub Actions** (`.github/workflows/ci.yml` + `.github/workflows/docker-publish.yml`), builds a multi-arch (`amd64` + `arm64`) Docker image, and publishes it to **GitHub Container Registry (`ghcr.io`)**.

On your server:

```bash
cp .env.example .env
# Set GHCR_IMAGE=<your-github-user>/<repo-name> and NEXT_PUBLIC_SITE_URL=https://yourdomain.de

docker compose -f docker-compose.prod.yml up -d
```

- **App self-updates:** Watchtower polls `ghcr.io` every 5 minutes and automatically rolls out new builds pushed to `main` (cleaning up old images).
- **Data self-refreshes:** The container runs an initial live sync 5 seconds after boot and re-syncs all user-tracked PLZs automatically every `AUTO_SYNC_INTERVAL_MINUTES` (default: 180 min).
- **HTTPS:** See [Caddyfile.example](Caddyfile.example) and [DEPLOY.md](DEPLOY.md) for a 5-line automatic Let's Encrypt setup.

---

## Disclaimer

This is an independent, non-commercial personal & portfolio project. Not affiliated with Monster Beverage Corporation or any listed supermarket chain. Prices and availability are sourced from public German promotional leaflets and community reports without warranty.

## License

[MIT](LICENSE)
