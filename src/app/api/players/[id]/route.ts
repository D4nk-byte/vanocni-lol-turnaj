import { NextRequest, NextResponse } from "next/server";
import { deletePlayer, updatePlayer } from "@/lib/db";
import { requireAdminApi, sanitizeProfileUrl } from "@/lib/api-helpers";
import { PLAYER_RANKS, PLAYER_ROLES } from "@/lib/constants";
import type { PlayerRank, PlayerRole } from "@/lib/types";

const VALID_ROLES = new Set<string>(PLAYER_ROLES.map((r) => r.value));
const VALID_RANKS = new Set<string>(PLAYER_RANKS.map((r) => r.value));

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const playerId = Number(id);
  if (!Number.isInteger(playerId) || playerId <= 0) {
    return NextResponse.json({ error: "Neplatné ID hráče." }, { status: 400 });
  }

  try {
    const body = await request.json();

    if (body?.role !== undefined && !VALID_ROLES.has(body.role)) {
      return NextResponse.json({ error: "Neplatná role hráče." }, { status: 400 });
    }
    if (body?.rank !== undefined && !VALID_RANKS.has(body.rank)) {
      return NextResponse.json({ error: "Neplatný rank hráče." }, { status: 400 });
    }

    let parsedPeakRank: PlayerRank | null | undefined = undefined;
    if (body?.peak_rank !== undefined) {
      if (body.peak_rank === null || body.peak_rank === "") {
        parsedPeakRank = null;
      } else if (typeof body.peak_rank === "string" && VALID_RANKS.has(body.peak_rank)) {
        parsedPeakRank = body.peak_rank as PlayerRank;
      } else {
        return NextResponse.json({ error: "Neplatný peak rank hráče." }, { status: 400 });
      }
    }

    let parsedFlexRank: PlayerRank | null | undefined = undefined;
    if (body?.flex_rank !== undefined) {
      if (body.flex_rank === null || body.flex_rank === "") {
        parsedFlexRank = null;
      } else if (typeof body.flex_rank === "string" && VALID_RANKS.has(body.flex_rank)) {
        parsedFlexRank = body.flex_rank as PlayerRank;
      } else {
        return NextResponse.json({ error: "Neplatný Flex rank hráče." }, { status: 400 });
      }
    }

    let parsedFlexPeakRank: PlayerRank | null | undefined = undefined;
    if (body?.flex_peak_rank !== undefined) {
      if (body.flex_peak_rank === null || body.flex_peak_rank === "") {
        parsedFlexPeakRank = null;
      } else if (typeof body.flex_peak_rank === "string" && VALID_RANKS.has(body.flex_peak_rank)) {
        parsedFlexPeakRank = body.flex_peak_rank as PlayerRank;
      } else {
        return NextResponse.json({ error: "Neplatný Flex peak rank hráče." }, { status: 400 });
      }
    }

    let parsedCustomPoints: number | null | undefined = undefined;
    if (body?.custom_points !== undefined) {
      if (body.custom_points === null || body.custom_points === "") {
        parsedCustomPoints = null;
      } else {
        const n = Number(body.custom_points);
        parsedCustomPoints = Number.isFinite(n) ? n : null;
      }
    }

    const updated = updatePlayer(playerId, {
      riot_id: typeof body?.riot_id === "string" ? body.riot_id : undefined,
      role: body?.role as PlayerRole | undefined,
      rank: body?.rank as PlayerRank | undefined,
      peak_rank: parsedPeakRank,
      flex_rank: parsedFlexRank,
      flex_peak_rank: parsedFlexPeakRank,
      peak_is_all_time:
        typeof body?.peak_is_all_time === "boolean"
          ? body.peak_is_all_time
          : undefined,
      is_captain:
        typeof body?.is_captain === "boolean"
          ? body.is_captain
          : undefined,
      profile_url:
        body?.profile_url !== undefined
          ? sanitizeProfileUrl(body.profile_url)
          : undefined,
      custom_points: parsedCustomPoints,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Hráč nebyl nalezen." },
        { status: 404 }
      );
    }

    return NextResponse.json({ player: updated });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se upravit hráče." },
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
  const playerId = Number(id);
  if (!Number.isInteger(playerId) || playerId <= 0) {
    return NextResponse.json({ error: "Neplatné ID hráče." }, { status: 400 });
  }

  const deleted = deletePlayer(playerId);
  if (!deleted) {
    return NextResponse.json({ error: "Hráč nebyl nalezen." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
