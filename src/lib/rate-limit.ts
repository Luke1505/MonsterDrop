import type { NextRequest } from "next/server";

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

// Periodic cleanup to avoid unbounded memory growth on long-running servers
const globalCleanup = globalThis as unknown as { __rateLimitCleanup?: boolean };
if (!globalCleanup.__rateLimitCleanup) {
  globalCleanup.__rateLimitCleanup = true;
  const t = setInterval(() => {
    const cutoff = Date.now() - 15 * 60_000;
    for (const [k, b] of buckets.entries()) {
      b.timestamps = b.timestamps.filter((ts) => ts > cutoff);
      if (b.timestamps.length === 0) buckets.delete(k);
    }
  }, 10 * 60_000);
  if (typeof t.unref === "function") t.unref();
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "local";
}

export function checkRateLimit(
  req: NextRequest,
  scope: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const ip = getClientIp(req);
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const windowStart = now - windowMs;

  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}
