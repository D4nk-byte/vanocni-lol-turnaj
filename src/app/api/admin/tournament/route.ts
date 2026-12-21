import { NextRequest, NextResponse } from "next/server";
import {
  ensureCloudHydrated,
  getAdminTournamentData,
  updateSettings,
} from "@/lib/db";
import { isCloudSyncConfigured } from "@/lib/cloud-sync";
import { requireAdminApi } from "@/lib/api-helpers";
import type { BracketFormat, TournamentMode } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;

  await ensureCloudHydrated();
  const data = getAdminTournamentData();
  return NextResponse.json(
    { ...data, cloudSyncEnabled: isCloudSyncConfigured() },
    {
      headers: { "Cache-Control": "no-store" },
    }
  );
}

export async function PATCH(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const mode = body?.mode as TournamentMode | undefined;
    if (
      mode !== undefined &&
      mode !== "LOCK_IN" &&
      mode !== "PRE_TOURNAMENT" &&
      mode !== "LIVE"
    ) {
      return NextResponse.json(
        { error: "Neplatný mód turnaje." },
        { status: 400 }
      );
    }

    const validFormats = new Set([
      "THREE_STEPS",
      "VANOCNI_PLAYOFF",
      "SINGLE_ELIMINATION",
      "DOUBLE_ELIMINATION",
      "ROUND_ROBIN",
      "CUSTOM",
    ]);
    const bracketFormat =
      typeof body?.bracket_format === "string" &&
      validFormats.has(body.bracket_format)
        ? (body.bracket_format as BracketFormat)
        : undefined;

    const updated = updateSettings({
      name: typeof body?.name === "string" ? body.name : undefined,
      subtitle: typeof body?.subtitle === "string" ? body.subtitle : undefined,
      mode,
      bracket_format: bracketFormat,
      elo_offrole_threshold:
        typeof body?.elo_offrole_threshold === "number"
          ? body.elo_offrole_threshold
          : undefined,
      elo_max_threshold:
        typeof body?.elo_max_threshold === "number"
          ? body.elo_max_threshold
          : undefined,
      elo_current_weight:
        typeof body?.elo_current_weight === "number"
          ? body.elo_current_weight
          : undefined,
      elo_peak_years:
        typeof body?.elo_peak_years === "number"
          ? body.elo_peak_years
          : undefined,
      elo_flex_weight:
        typeof body?.elo_flex_weight === "number"
          ? body.elo_flex_weight
          : undefined,
      show_public_elo_warnings:
        typeof body?.show_public_elo_warnings === "boolean"
          ? body.show_public_elo_warnings
          : undefined,
      rank_points:
        body?.rank_points && typeof body.rank_points === "object"
          ? body.rank_points
          : undefined,
      custom_texts:
        body?.custom_texts && typeof body.custom_texts === "object"
          ? body.custom_texts
          : undefined,
    });

    return NextResponse.json({ settings: updated });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se uložit nastavení turnaje." },
      { status: 400 }
    );
  }
}
