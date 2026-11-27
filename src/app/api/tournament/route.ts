import { NextResponse } from "next/server";
import { ensureCloudHydrated, getPublicTournamentData } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureCloudHydrated();
  const data = getPublicTournamentData();
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
