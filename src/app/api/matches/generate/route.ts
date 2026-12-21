import { NextRequest, NextResponse } from "next/server";
import { generateBracket } from "@/lib/db";
import { requireAdminApi } from "@/lib/api-helpers";
import type { BracketFormat } from "@/lib/types";

const VALID_FORMATS = new Set<string>([
  "THREE_STEPS",
  "VANOCNI_PLAYOFF",
  "SINGLE_ELIMINATION",
  "DOUBLE_ELIMINATION",
  "ROUND_ROBIN",
]);

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const format: BracketFormat =
      typeof body?.format === "string" && VALID_FORMATS.has(body.format)
        ? (body.format as BracketFormat)
        : "SINGLE_ELIMINATION";
    const mode = body?.mode === "SEEDED" ? "SEEDED" : "RANDOM";
    const teamIds = Array.isArray(body?.teamIds)
      ? body.teamIds
          .map(Number)
          .filter((n: number) => Number.isInteger(n) && n > 0)
      : undefined;
    const bestOf = [1, 2, 3, 5, 7].includes(Number(body?.bestOf))
      ? Number(body.bestOf)
      : 1;
    const finalBestOf = [1, 2, 3, 5, 7].includes(Number(body?.finalBestOf))
      ? Number(body.finalBestOf)
      : 3;
    const bracketSize = [4, 8, 16].includes(Number(body?.bracketSize))
      ? Number(body.bracketSize)
      : undefined;

    const matches = generateBracket({
      format,
      mode,
      teamIds,
      bestOf,
      finalBestOf,
      bracketSize,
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
