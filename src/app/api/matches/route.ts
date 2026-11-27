import { NextRequest, NextResponse } from "next/server";
import { createMatch } from "@/lib/db";
import { requireAdminApi } from "@/lib/api-helpers";

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const round = Number(body?.round);
    if (!Number.isInteger(round) || round < 1) {
      return NextResponse.json({ error: "Neplatné kolo zápasu." }, { status: 400 });
    }

    const bestOf = Number(body?.best_of ?? 1);
    const match = createMatch({
      round,
      position: typeof body?.position === "number" ? body.position : undefined,
      round_name: typeof body?.round_name === "string" ? body.round_name : "",
      best_of: [1, 3, 5].includes(bestOf) ? bestOf : 1,
      team1_id:
        body?.team1_id === null || body?.team1_id === ""
          ? null
          : Number(body?.team1_id) || null,
      team2_id:
        body?.team2_id === null || body?.team2_id === ""
          ? null
          : Number(body?.team2_id) || null,
      scheduled_time:
        typeof body?.scheduled_time === "string" ? body.scheduled_time : "",
      next_match_id:
        body?.next_match_id === null || body?.next_match_id === ""
          ? null
          : Number(body?.next_match_id) || null,
      next_match_slot:
        body?.next_match_slot === 1 || body?.next_match_slot === 2
          ? body.next_match_slot
          : null,
    });

    return NextResponse.json({ match }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se vytvořit zápas." },
      { status: 400 }
    );
  }
}
