import { ensureDbReady, seedDemoDealsIfEmpty } from "./bootstrap";

async function main() {
  console.log("Initializing Monster Deals SQLite database...");
  await ensureDbReady();
  await seedDemoDealsIfEmpty();
  console.log("Database ready and seeded.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to seed database:", err);
  process.exit(1);
});
