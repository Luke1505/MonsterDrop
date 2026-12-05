import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { syncRuns } from "@/db/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import { runLiveSync } from "@/lib/scrapers/sync";
import { desc } from "drizzle-orm";

export async function GET() {
  await ensureDbReady();
  const runs = await db
    .select()
    .from(syncRuns)
    .orderBy(desc(syncRuns.id))
    .limit(20);
  return NextResponse.json({ runs });
}

export async function POST(req: NextRequest) {
  const secret = process.env.SYNC_SECRET;
  const auth = req.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!secret || auth !== `Bearer ${secret}`) {
    const rl = checkRateLimit(req, "sync_post", 5, 5 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Sync-Limit erreicht. Bitte warte ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
  }

  const body = (await req.json().catch(() => ({}))) as { plz?: string };
  const summary = await runLiveSync(body.plz);
  return NextResponse.json(summary);
}
