import { runLiveSync, syncAllTrackedPlzs } from "@/lib/scrapers/sync";

async function main() {
  const plzArg = process.argv[2];
  if (plzArg) {
    console.log(`[MonsterPreis] Running live sync for PLZ ${plzArg}...`);
    const summary = await runLiveSync(plzArg);
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log("[MonsterPreis] Running live sync for all tracked PLZs...");
    const summary = await syncAllTrackedPlzs();
    console.log(JSON.stringify(summary, null, 2));
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("[MonsterPreis] Sync failed:", err);
  process.exit(1);
});
