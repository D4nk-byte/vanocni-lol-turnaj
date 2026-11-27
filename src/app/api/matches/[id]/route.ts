import { NextRequest, NextResponse } from "next/server";
import { deleteMatch, getMatches, updateMatch } from "@/lib/db";
import { requireAdminApi } from "@/lib/api-helpers";
import type { MatchStatus } from "@/lib/types";

const VALID_STATUSES = new Set<string>(["SCHEDULED", "LIVE", "FINISHED"]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const matchId = Number(id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    return NextResponse.json({ error: "Neplatné ID zápasu." }, { status: 400 });
  }

  try {
    const body = await request.json();

    if (body?.status !== undefined && !VALID_STATUSES.has(body.status)) {
      return NextResponse.json(
        { error: "Neplatný stav zápasu." },
        { status: 400 }
      );
    }

    const parseNullableId = (val: unknown): number | null | undefined => {
      if (val === undefined) return undefined;
      if (val === null || val === "") return null;
      const n = Number(val);
      return Number.isInteger(n) && n > 0 ? n : null;
    };

    const updated = updateMatch(matchId, {
      round: typeof body?.round === "number" ? body.round : undefined,
      position: typeof body?.position === "number" ? body.position : undefined,
      round_name:
        typeof body?.round_name === "string" ? body.round_name : undefined,
      best_of:
        typeof body?.best_of === "number" && [1, 3, 5].includes(body.best_of)
          ? body.best_of
          : undefined,
      team1_id: parseNullableId(body?.team1_id),
      team2_id: parseNullableId(body?.team2_id),
      score1:
        typeof body?.score1 === "number" && body.score1 >= 0
          ? body.score1
          : undefined,
      score2:
        typeof body?.score2 === "number" && body.score2 >= 0
          ? body.score2
          : undefined,
      status: body?.status as MatchStatus | undefined,
      winner_id: parseNullableId(body?.winner_id),
      next_match_id: parseNullableId(body?.next_match_id),
      next_match_slot:
        body?.next_match_slot === undefined
          ? undefined
          : body?.next_match_slot === 1 || body?.next_match_slot === 2
          ? body.next_match_slot
          : null,
      scheduled_time:
        typeof body?.scheduled_time === "string"
          ? body.scheduled_time
          : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Zápas nebyl nalezen." },
        { status: 404 }
      );
    }

    // Return all matches because winner advancement may have updated next_match
    return NextResponse.json({ match: updated, matches: getMatches() });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se upravit zápas." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const matchId = Number(id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    return NextResponse.json({ error: "Neplatné ID zápasu." }, { status: 400 });
  }

  const deleted = deleteMatch(matchId);
  if (!deleted) {
    return NextResponse.json({ error: "Zápas nebyl nalezen." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, matches: getMatches() });
}
