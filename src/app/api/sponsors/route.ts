import { NextRequest, NextResponse } from "next/server";
import { createSponsor, getSponsors } from "@/lib/db";
import {
  requireAdminApi,
  sanitizeLogoUrl,
  sanitizeProfileUrl,
} from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ sponsors: getSponsors() });
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json(
        { error: "Název sponzora je povinný." },
        { status: 400 }
      );
    }

    const sponsor = createSponsor({
      name,
      website_url: sanitizeProfileUrl(body?.website_url),
      icon_url: sanitizeLogoUrl(body?.icon_url),
      emoji: typeof body?.emoji === "string" ? body.emoji.trim().slice(0, 8) : "",
      tier: typeof body?.tier === "string" ? body.tier.trim().slice(0, 40) : "Partner",
    });

    return NextResponse.json({ sponsor }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se přidat sponzora." },
      { status: 400 }
    );
  }
}
