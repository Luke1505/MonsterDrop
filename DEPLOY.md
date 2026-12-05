# Go-Live & Deployment Guide (MonsterDrop)

MonsterDrop is built as a self-contained **Next.js standalone + SQLite** app with a built-in background scraper scheduler — no external database or cron server required.

## Option 1: Self-Updating Docker Stack (GitHub Actions + GHCR + Watchtower) — Recommended

Every push to `main` automatically builds and publishes a fresh multi-arch Docker image to `ghcr.io/<your-user>/<your-repo>:latest`.

1. On your server, copy `docker-compose.prod.yml` and `.env.example` → `.env`:
   ```bash
   cp .env.example .env
   nano .env
   ```
   Set:
   - `GHCR_IMAGE=<your-github-username>/<repo-name>`
   - `NEXT_PUBLIC_SITE_URL=https://deine-domain.de`
   - `SYNC_SECRET=<random-secret>` (optional, protects manual `/api/sync`)

2. Start the self-updating stack:
   ```bash
   docker compose -f docker-compose.prod.yml up -d
   ```
   Watchtower checks every 5 minutes for newly pushed images and restarts `monsterdrop` seamlessly while preserving your SQLite volume (`monster_data`).

3. Verify health:
   ```bash
   curl http://127.0.0.1:3000/api/health
   ```
   Expected: `{"status":"ok","db":"connected",...}`

4. Put **Caddy** in front for automatic HTTPS (see `Caddyfile.example`):
   ```bash
   sudo cp Caddyfile.example /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   ```

## Option 2: Build Locally on VPS (`docker-compose.yml`)

```bash
docker compose up -d --build
```

## Option 2: Coolify / Dokploy / Railway

- Point directly to this Git repository and select **Dockerfile** build mode.
- Mount a persistent volume at `/app/data` (so SQLite survives redeploys).
- Set `NEXT_PUBLIC_SITE_URL` and `DATABASE_URL=file:/app/data/monster-tracker.db`.
- Set Healthcheck path to `/api/health`.

## How Automatic Sync Works in Production

- Any 5-digit German PLZ entered by a visitor is stored in `tracked_plzs`.
- If that PLZ hasn't been synced in the last 60 minutes, live offers are fetched immediately from **kaufDA**, **Marktguru**, and **Aktionspreis**.
- The server's built-in scheduler (`src/instrumentation.ts`) refreshes all tracked PLZs every `AUTO_SYNC_INTERVAL_MINUTES` (default: 180 min) and dispatches matching price alerts (Discord, Telegram, Email, Browser Push).

## Built-in Production Protections

- Rate limiting on `POST /api/deals`, `POST /api/deals/[id]/vote`, `POST /api/alerts`, and `POST /api/sync`.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- `robots.txt` & `sitemap.xml` generated automatically from `NEXT_PUBLIC_SITE_URL`.
