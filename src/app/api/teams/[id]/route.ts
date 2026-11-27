import { NextRequest, NextResponse } from "next/server";
import { deleteTeam, updateTeam } from "@/lib/db";
import { requireAdminApi, sanitizeLogoUrl } from "@/lib/api-helpers";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const teamId = Number(id);
  if (!Number.isInteger(teamId) || teamId <= 0) {
    return NextResponse.json({ error: "Neplatné ID týmu." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const updated = updateTeam(teamId, {
      name: typeof body?.name === "string" ? body.name : undefined,
      tag: typeof body?.tag === "string" ? body.tag : undefined,
      color: typeof body?.color === "string" ? body.color : undefined,
      logo_url:
        body?.logo_url !== undefined ? sanitizeLogoUrl(body.logo_url) : undefined,
      seed_order:
        typeof body?.seed_order === "number" ? body.seed_order : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: "Tým nebyl nalezen." }, { status: 404 });
    }

    return NextResponse.json({ team: updated });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se upravit tým." },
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
  const teamId = Number(id);
  if (!Number.isInteger(teamId) || teamId <= 0) {
    return NextResponse.json({ error: "Neplatné ID týmu." }, { status: 400 });
  }

  const deleted = deleteTeam(teamId);
  if (!deleted) {
    return NextResponse.json({ error: "Tým nebyl nalezen." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
