import { ensureCloudHydrated, getPublicTournamentData } from "@/lib/db";
import { PublicTournamentClient } from "@/components/PublicTournamentClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureCloudHydrated();
  const initialData = getPublicTournamentData();
  return <PublicTournamentClient initialData={initialData} />;
}
