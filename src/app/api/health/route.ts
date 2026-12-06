import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { deals, syncRuns, trackedPlzs } from "@/db/schema";
import { getBerlinDateStr } from "@/lib/pricing";
import { desc, eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDbReady();
    const todayStr = getBerlinDateStr(0);

    const [dealCountRows, plzCountRows, lastSyncRows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(deals)
        .where(eq(deals.isActive, true)),
      db.select({ count: sql<number>`count(*)` }).from(trackedPlzs),
      db
        .select()
        .from(syncRuns)
        .where(eq(syncRuns.status, "success"))
        .orderBy(desc(syncRuns.id))
        .limit(1),
    ]);

    return NextResponse.json({
      status: "ok",
      db: "connected",
      today: todayStr,
      activeDeals: dealCountRows[0]?.count ?? 0,
      trackedPlzs: plzCountRows[0]?.count ?? 0,
      lastSyncAt: lastSyncRows[0]?.finishedAt ?? null,
      uptimeSeconds: Math.floor(process.uptime()),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        db: "disconnected",
        error: err instanceof Error ? err.message : "Health check failed",
      },
      { status: 503 }
    );
  }
}
