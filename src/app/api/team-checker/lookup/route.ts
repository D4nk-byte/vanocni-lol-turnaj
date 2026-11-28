import { NextRequest, NextResponse } from "next/server";
import { ensureCloudHydrated, getSettings } from "@/lib/db";
import { lookupPlayerOnOpgg } from "@/lib/opgg-lookup";

export const dynamic = "force-dynamic";

const rateMap = new Map<string, { count: number; resetAt: number }>();
const MAX_REQ_PER_MIN = 30;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= MAX_REQ_PER_MIN) return false;
  entry.count += 1;
  return true;
}

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: "Příliš mnoho dotazů na OP.GG, zkuste to prosím za chvíli." },
      { status: 429 }
    );
  }

  try {
    await ensureCloudHydrated();
    const body = await request.json();
    const riotId = typeof body?.riot_id === "string" ? body.riot_id.trim() : "";
    const region = typeof body?.region === "string" ? body.region.trim() : "eune";

    if (!riotId) {
      return NextResponse.json(
        { error: "Zadejte Riot ID (např. Hráč#EUNE)." },
        { status: 400 }
      );
    }

    const settings = getSettings();
    const result = await lookupPlayerOnOpgg(
      riotId,
      region,
      settings.elo_peak_years ?? 2
    );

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
