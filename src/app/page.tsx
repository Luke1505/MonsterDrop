import { queryDealsPayload } from "@/lib/deals-query";
import { MonsterTrackerApp } from "@/components/MonsterTrackerApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await queryDealsPayload({ plz: "40547,40549" });
  return <MonsterTrackerApp initialData={initialData} />;
}
