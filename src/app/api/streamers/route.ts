import { NextRequest, NextResponse } from "next/server";
import { createStreamer, getStreamers } from "@/lib/db";
import {
  requireAdminApi,
  sanitizeLogoUrl,
  sanitizeProfileUrl,
} from "@/lib/api-helpers";
import type { StreamPlatform } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_PLATFORMS = new Set<string>(["TWITCH", "YOUTUBE", "KICK", "OTHER"]);

function detectPlatform(url: string, explicit?: string): StreamPlatform {
  if (explicit && VALID_PLATFORMS.has(explicit)) {
    return explicit as StreamPlatform;
  }
  const lower = url.toLowerCase();
  if (lower.includes("twitch.tv")) return "TWITCH";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "YOUTUBE";
  if (lower.includes("kick.com")) return "KICK";
  return "OTHER";
}

export async function GET() {
  return NextResponse.json({ streamers: getStreamers() });
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const streamUrl = sanitizeProfileUrl(body?.stream_url);

    if (!name || !streamUrl) {
      return NextResponse.json(
        { error: "Jméno streamera a platná URL streamu jsou povinné." },
        { status: 400 }
      );
    }

    const streamer = createStreamer({
      name,
      stream_url: streamUrl,
      platform: detectPlatform(streamUrl, body?.platform),
      avatar_url: sanitizeLogoUrl(body?.avatar_url),
      description:
        typeof body?.description === "string" ? body.description.trim() : "",
      is_live: Boolean(body?.is_live),
    });

    return NextResponse.json({ streamer }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se přidat streamera." },
      { status: 400 }
    );
  }
}
