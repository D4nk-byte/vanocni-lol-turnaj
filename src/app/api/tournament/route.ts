import { NextResponse } from "next/server";
import { ensureCloudHydrated, getPublicTournamentData } from "@/lib/db";
import { enrichStreamersLiveStatus } from "@/lib/stream-resolver";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureCloudHydrated();
  const data = getPublicTournamentData();
  data.streamers = await enrichStreamersLiveStatus(data.streamers);
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
