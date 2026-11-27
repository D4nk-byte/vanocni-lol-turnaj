import { NextRequest, NextResponse } from "next/server";
import { exportFullBackup, importFullBackup } from "@/lib/db";
import { requireAdminApi } from "@/lib/api-helpers";
import type { TournamentData } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const data = exportFullBackup();
  return new NextResponse(JSON.stringify(data, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="vanocni-lol-turnaj-zaloha.json"',
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = (await request.json()) as TournamentData;
    if (!body || typeof body !== "object" || !Array.isArray(body.teams)) {
      return NextResponse.json(
        { error: "Neplatný formát záložního JSON souboru." },
        { status: 400 }
      );
    }
    const restored = importFullBackup(body);
    return NextResponse.json(restored);
  } catch {
    return NextResponse.json(
      { error: "Obnovení ze zálohy se nezdařilo." },
      { status: 400 }
    );
  }
}
