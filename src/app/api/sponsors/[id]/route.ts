import { NextRequest, NextResponse } from "next/server";
import { deleteSponsor, updateSponsor } from "@/lib/db";
import {
  requireAdminApi,
  sanitizeLogoUrl,
  sanitizeProfileUrl,
} from "@/lib/api-helpers";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const sponsorId = Number(id);
  if (!Number.isInteger(sponsorId) || sponsorId <= 0) {
    return NextResponse.json({ error: "Neplatné ID sponzora." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const updated = updateSponsor(sponsorId, {
      name: typeof body?.name === "string" ? body.name : undefined,
      website_url:
        body?.website_url !== undefined
          ? sanitizeProfileUrl(body.website_url)
          : undefined,
      icon_url:
        body?.icon_url !== undefined
          ? sanitizeLogoUrl(body.icon_url)
          : undefined,
      emoji:
        typeof body?.emoji === "string" ? body.emoji.trim().slice(0, 8) : undefined,
      tier:
        typeof body?.tier === "string" ? body.tier.trim().slice(0, 40) : undefined,
      sort_order:
        typeof body?.sort_order === "number" ? body.sort_order : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Sponzor nebyl nalezen." },
        { status: 404 }
      );
    }

    return NextResponse.json({ sponsor: updated });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se upravit sponzora." },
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
  const sponsorId = Number(id);
  if (!Number.isInteger(sponsorId) || sponsorId <= 0) {
    return NextResponse.json({ error: "Neplatné ID sponzora." }, { status: 400 });
  }

  const deleted = deleteSponsor(sponsorId);
  if (!deleted) {
    return NextResponse.json(
      { error: "Sponzor nebyl nalezen." },
      { status: 404 }
    );
  }

  return NextResponse.json({ deleted: true });
}
