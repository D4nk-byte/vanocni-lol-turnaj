import { NextRequest, NextResponse } from "next/server";
import {
  clearAllTournamentData,
  getAdminTournamentData,
  reseedDemoData,
} from "@/lib/db";
import { requireAdminApi } from "@/lib/api-helpers";

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const action = body?.action;

    if (action === "CLEAR") {
      clearAllTournamentData();
    } else if (action === "RESEED") {
      reseedDemoData();
    } else {
      return NextResponse.json({ error: "Neplatná akce." }, { status: 400 });
    }

    return NextResponse.json(getAdminTournamentData());
  } catch {
    return NextResponse.json(
      { error: "Operace se nezdařila." },
      { status: 500 }
    );
  }
}
