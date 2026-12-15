import { NextRequest, NextResponse } from "next/server";
import { createPlayer } from "@/lib/db";
import { requireAdminApi, sanitizeProfileUrl } from "@/lib/api-helpers";
import { PLAYER_RANKS, PLAYER_ROLES } from "@/lib/constants";
import type { PlayerRank, PlayerRole } from "@/lib/types";

const VALID_ROLES = new Set<string>(PLAYER_ROLES.map((r) => r.value));
const VALID_RANKS = new Set<string>(PLAYER_RANKS.map((r) => r.value));

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const teamId = Number(body?.team_id);
    const riotId = typeof body?.riot_id === "string" ? body.riot_id.trim() : "";
    const role = typeof body?.role === "string" ? body.role : "";
    const rank = typeof body?.rank === "string" ? body.rank : "UNRANKED";

    if (!Number.isInteger(teamId) || teamId <= 0) {
      return NextResponse.json({ error: "Neplatný tým." }, { status: 400 });
    }
    if (!riotId) {
      return NextResponse.json(
        { error: "Riot ID / přezdívka hráče je povinná." },
        { status: 400 }
      );
    }
    if (!VALID_ROLES.has(role)) {
      return NextResponse.json({ error: "Neplatná role hráče." }, { status: 400 });
    }
    if (!VALID_RANKS.has(rank)) {
      return NextResponse.json({ error: "Neplatný rank hráče." }, { status: 400 });
    }

    let peakRank: PlayerRank | null = null;
    if (body?.peak_rank !== undefined && body?.peak_rank !== null && body?.peak_rank !== "") {
      if (typeof body.peak_rank !== "string" || !VALID_RANKS.has(body.peak_rank)) {
        return NextResponse.json({ error: "Neplatný peak rank hráče." }, { status: 400 });
      }
      peakRank = body.peak_rank as PlayerRank;
    }

    let flexRank: PlayerRank | null = null;
    if (body?.flex_rank !== undefined && body?.flex_rank !== null && body?.flex_rank !== "") {
      if (typeof body.flex_rank !== "string" || !VALID_RANKS.has(body.flex_rank)) {
        return NextResponse.json({ error: "Neplatný Flex rank hráče." }, { status: 400 });
      }
      flexRank = body.flex_rank as PlayerRank;
    }

    let flexPeakRank: PlayerRank | null = null;
    if (body?.flex_peak_rank !== undefined && body?.flex_peak_rank !== null && body?.flex_peak_rank !== "") {
      if (typeof body.flex_peak_rank !== "string" || !VALID_RANKS.has(body.flex_peak_rank)) {
        return NextResponse.json({ error: "Neplatný Flex peak rank hráče." }, { status: 400 });
      }
      flexPeakRank = body.flex_peak_rank as PlayerRank;
    }

    const customPoints =
      body?.custom_points === null || body?.custom_points === "" || body?.custom_points === undefined
        ? null
        : Number(body.custom_points);

    const player = createPlayer({
      team_id: teamId,
      riot_id: riotId,
      role: role as PlayerRole,
      rank: rank as PlayerRank,
      peak_rank: peakRank,
      flex_rank: flexRank,
      flex_peak_rank: flexPeakRank,
      peak_is_all_time: Boolean(body?.peak_is_all_time),
      is_captain: Boolean(body?.is_captain),
      profile_url: sanitizeProfileUrl(body?.profile_url),
      custom_points: Number.isFinite(customPoints) ? customPoints : null,
    });

    return NextResponse.json({ player }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se přidat hráče." },
      { status: 400 }
    );
  }
}
