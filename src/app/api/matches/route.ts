import { NextRequest, NextResponse } from "next/server";
import { createMatch } from "@/lib/db";
import { requireAdminApi } from "@/lib/api-helpers";
import type { BracketGroup } from "@/lib/types";

const VALID_GROUPS = new Set<string>(["UPPER", "LOWER", "FINAL", "GROUP"]);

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
    const group: BracketGroup =
      typeof body?.bracket_group === "string" &&
      VALID_GROUPS.has(body.bracket_group)
        ? (body.bracket_group as BracketGroup)
        : "UPPER";

    const parseId = (v: unknown) =>
      v === null || v === "" || v === undefined ? null : Number(v) || null;

    const match = createMatch({
      round,
      position: typeof body?.position === "number" ? body.position : undefined,
      round_name: typeof body?.round_name === "string" ? body.round_name : "",
      bracket_group: group,
      best_of: [1, 2, 3, 5, 7].includes(bestOf) ? bestOf : 1,
      team1_id: parseId(body?.team1_id),
      team2_id: parseId(body?.team2_id),
      scheduled_time:
        typeof body?.scheduled_time === "string" ? body.scheduled_time : "",
      next_match_id: parseId(body?.next_match_id),
      next_match_slot:
        body?.next_match_slot === 1 || body?.next_match_slot === 2
          ? body.next_match_slot
          : null,
      loser_next_match_id: parseId(body?.loser_next_match_id),
      loser_next_match_slot:
        body?.loser_next_match_slot === 1 || body?.loser_next_match_slot === 2
          ? body.loser_next_match_slot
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
