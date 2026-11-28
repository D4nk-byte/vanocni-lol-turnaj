import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/api-helpers";
import { getSettings } from "@/lib/db";
import { lookupPlayerOnOpgg } from "@/lib/opgg-lookup";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const riotId = typeof body?.riot_id === "string" ? body.riot_id.trim() : "";
    const region = typeof body?.region === "string" ? body.region.trim() : "eune";
    const settings = getSettings();
    const peakYears =
      typeof body?.peak_years === "number" && Number.isFinite(body.peak_years)
        ? body.peak_years
        : settings.elo_peak_years ?? 2;

    if (!riotId) {
      return NextResponse.json(
        { error: "Zadejte Riot ID (např. Hráč#EUNE)." },
        { status: 400 }
      );
    }

    const result = await lookupPlayerOnOpgg(riotId, region, peakYears);
    if (!result) {
      return NextResponse.json(
        {
          error:
            "Profil na OP.GG nebyl nalezen (zkontrolujte Riot ID včetně #TAG).",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se načíst data z OP.GG." },
      { status: 500 }
    );
  }
}
