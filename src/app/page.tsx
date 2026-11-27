import { ensureCloudHydrated, getPublicTournamentData } from "@/lib/db";
import { enrichStreamersLiveStatus } from "@/lib/stream-resolver";
import { PublicTournamentClient } from "@/components/PublicTournamentClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureCloudHydrated();
  const initialData = getPublicTournamentData();
  initialData.streamers = await enrichStreamersLiveStatus(initialData.streamers);
  return <PublicTournamentClient initialData={initialData} />;
}
