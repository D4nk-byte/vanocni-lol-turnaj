import { NextRequest, NextResponse } from "next/server";
import { createTeam, getTeamsWithPlayers } from "@/lib/db";
import { requireAdminApi, sanitizeLogoUrl } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const teams = getTeamsWithPlayers();
  return NextResponse.json({ teams });
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const tag = typeof body?.tag === "string" ? body.tag.trim() : "";

    if (!name || !tag) {
      return NextResponse.json(
        { error: "Název týmu a zkratka (TAG) jsou povinné." },
        { status: 400 }
      );
    }

    const team = createTeam({
      name,
      tag,
      color: typeof body?.color === "string" ? body.color : "#38BDF8",
      logo_url: sanitizeLogoUrl(body?.logo_url),
    });

    return NextResponse.json({ team }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se vytvořit tým." },
      { status: 400 }
    );
  }
}
