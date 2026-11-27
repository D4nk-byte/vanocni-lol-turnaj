import { NextRequest, NextResponse } from "next/server";
import { generateSingleEliminationBracket } from "@/lib/db";
import { requireAdminApi } from "@/lib/api-helpers";

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const mode = body?.mode === "SEEDED" ? "SEEDED" : "RANDOM";
    const teamIds = Array.isArray(body?.teamIds)
      ? body.teamIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0)
      : undefined;
    const bestOf = [1, 3, 5].includes(Number(body?.bestOf))
      ? Number(body.bestOf)
      : 1;
    const finalBestOf = [1, 3, 5].includes(Number(body?.finalBestOf))
      ? Number(body.finalBestOf)
      : 3;

    const matches = generateSingleEliminationBracket({
      mode,
      teamIds,
      bestOf,
      finalBestOf,
    });

    return NextResponse.json({ matches });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Nepodařilo se vygenerovat pavouka.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
