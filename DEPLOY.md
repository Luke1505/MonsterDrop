# Deploying MonsterDrop (Komodo + Nginx Proxy Manager / Docker)

MonsterDrop runs as a self-contained **Next.js standalone + SQLite** container with a **built-in live auto-sync scheduler** — your live deals stay fresh automatically inside the running container without needing periodic Docker rebuilds, and your SQLite DB persists in the `monster_data` volume across updates.

---

## Option A: Komodo + Nginx Proxy Manager (Same Setup as `megaluke.de`)

### 1. DNS
Create an `A` (and/or `AAAA`) DNS record pointing e.g. `monster.megaluke.de` to your server IP.

### 2. Create Stack in Komodo
- **Name:** `monsterdrop`
- **Server:** Select your Docker host
- **Source:** Git Repo → `Luke1505/MonsterDrop` (branch `main`)
- **Compose File:** `docker-compose.yml`
- **Build:** Enable **Build** on deploy (`docker compose up -d --build`). BuildKit caches `/pnpm/store` and `/app/.next/cache`, so code-update rebuilds take ~5–10 seconds.

### 3. Environment Variables (in Komodo Stack)
```env
MONSTER_BIND_ADDR=0.0.0.0:3085
NEXT_PUBLIC_SITE_URL=https://monster.megaluke.de
NEXT_PUBLIC_DEFAULT_PLZ=40547,40549
DEFAULT_PLZ=40547,40549
AUTO_SYNC_INTERVAL_MINUTES=180
# Optional:
SYNC_SECRET=
RESEND_API_KEY=
ALERT_FROM_EMAIL=alerts@megaluke.de
```
*(If Nginx Proxy Manager runs on the same Docker host in host mode, keep `127.0.0.1:3085` or attach to NPM's external Docker network.)*

### 4. Auto-Updates on Every Push to `main`
- Copy the **Stack Webhook URL** from Komodo.
- In GitHub (`Luke1505/MonsterDrop → Settings → Webhooks → Add webhook`):
  - **Payload URL:** Komodo Stack Webhook URL
  - **Content type:** `application/json`
  - **Events:** `Just the push event`
- Every `git push` to `main` now rebuilds and restarts `monsterdrop` automatically (SQLite data in `monster_data` stays intact).
- **Live deals & alerts:** No Komodo cron needed! MonsterDrop auto-syncs 5 seconds after container boot, whenever a visitor enters a new PLZ, every `AUTO_SYNC_INTERVAL_MINUTES` (default 180 min), and sends Sunday 18:00 digests automatically.

### 5. Nginx Proxy Manager
- Add Proxy Host for `monster.megaluke.de` → Forward to `<DOCKER_HOST_IP>:3085` (or `monsterdrop:3000` on a shared Docker network).
- Enable **SSL → Request Let's Encrypt Certificate**, **Force SSL**, and **HTTP/2 Support**.

### 6. Show Live Link & Embed on `megaluke.de`
Once `https://monster.megaluke.de` is live, add `"homepageUrl": "https://monster.megaluke.de"` (and optionally an `"iframe"` preview — `frame-ancestors 'self' https://megaluke.de` is already allowed in `next.config.ts`) to `.portfolio.json`. Your `megaluke-portfolio` 6-hour sync picks it up automatically!

---

## Option B: Prebuilt GHCR Image + Watchtower (`docker-compose.prod.yml`)

If you prefer pulling prebuilt images from GitHub Actions (`ghcr.io`) instead of building on your server:

```bash
cp .env.example .env
# Set GHCR_IMAGE=luke1505/monsterdrop and NEXT_PUBLIC_SITE_URL=https://monster.megaluke.de
docker compose -f docker-compose.prod.yml up -d
```

Watchtower checks `ghcr.io` every 5 minutes and automatically rolls out new pushes to `main`.

---

## Health Verification

```bash
curl http://127.0.0.1:3085/api/health
```
Expected: `{"status":"ok","db":"connected",...}`
