import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { syncRuns } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { runSundayDigestsIfDue } from "@/lib/alerts/dispatcher";
import { syncAllTrackedPlzs } from "./sync";

const globalForScheduler = globalThis as unknown as {
  __monsterSyncSchedulerStarted?: boolean;
};

async function runStartupSyncIfNeeded() {
  try {
    await ensureDbReady();
    const last = await db
      .select()
      .from(syncRuns)
      .where(eq(syncRuns.status, "success"))
      .orderBy(desc(syncRuns.id))
      .limit(1);

    const lastTs = last[0]?.finishedAt ? Date.parse(last[0].finishedAt) : 0;
    const staleMs = 60 * 60_000; // 60 minutes

    if (!lastTs || Date.now() - lastTs > staleMs) {
      const summary = await syncAllTrackedPlzs();
      if (summary) {
        console.log(
          `[MonsterDrop] Startup sync (${summary.plz}): ${summary.totalUpserted} deals, ${summary.forecastsUpdated} forecasts`
        );
      }
    }
  } catch (err) {
    console.error("[MonsterDrop] Startup sync error:", err);
  }
}

export function startBackgroundSyncScheduler() {
  if (globalForScheduler.__monsterSyncSchedulerStarted) return;
  globalForScheduler.__monsterSyncSchedulerStarted = true;

  const intervalMinutes = Math.max(
    15,
    parseInt(process.env.AUTO_SYNC_INTERVAL_MINUTES || "180", 10) || 180
  );
  const intervalMs = intervalMinutes * 60_000;

  // On fresh container boot (or stale DB), automatically populate deals after 5s
  const bootTimer = setTimeout(() => {
    void runStartupSyncIfNeeded();
  }, 5_000);
  if (typeof bootTimer.unref === "function") {
    bootTimer.unref();
  }

  const timer = setInterval(() => {
    syncAllTrackedPlzs()
      .then((summary) => {
        if (summary) {
          console.log(
            `[MonsterDrop] Auto-sync (${summary.plz}): ${summary.totalUpserted} deals, ${summary.forecastsUpdated} forecasts`
          );
        }
      })
      .catch((err) => {
        console.error("[MonsterDrop] Auto-sync error:", err);
      });
  }, intervalMs);

  if (typeof timer.unref === "function") {
    timer.unref();
  }

  // Check every 30 min whether Sunday 18:00 Europe/Berlin weekly digests are due
  const digestTimer = setInterval(() => {
    runSundayDigestsIfDue().catch((err) => {
      console.error("[MonsterDrop] Sunday digest error:", err);
    });
  }, 30 * 60_000);
  if (typeof digestTimer.unref === "function") {
    digestTimer.unref();
  }

  console.log(
    `[MonsterDrop] Background auto-sync enabled (every ${intervalMinutes} min)`
  );
}
