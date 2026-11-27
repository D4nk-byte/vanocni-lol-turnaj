import { NextResponse } from "next/server";
import { getPublicTournamentData } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = getPublicTournamentData();
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
