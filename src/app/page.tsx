import { getPublicTournamentData } from "@/lib/db";
import { PublicTournamentClient } from "@/components/PublicTournamentClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const initialData = getPublicTournamentData();
  return <PublicTournamentClient initialData={initialData} />;
}
