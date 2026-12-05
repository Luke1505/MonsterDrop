import { DEFAULT_PLZ } from "@/lib/config";
import { queryDealsPayload } from "@/lib/deals-query";
import { MonsterTrackerApp } from "@/components/MonsterTrackerApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await queryDealsPayload({ plz: DEFAULT_PLZ });
  return <MonsterTrackerApp initialData={initialData} />;
}
