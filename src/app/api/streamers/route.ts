import { NextRequest, NextResponse } from "next/server";
import { createStreamer, getStreamers } from "@/lib/db";
import {
  requireAdminApi,
  sanitizeLogoUrl,
  sanitizeProfileUrl,
} from "@/lib/api-helpers";
import {
  fetchGenericAvatar,
  fetchTwitchChannelInfo,
  parseStreamUrl,
} from "@/lib/stream-resolver";
import type { StreamPlatform } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_PLATFORMS = new Set<string>(["TWITCH", "YOUTUBE", "KICK", "OTHER"]);

export async function GET() {
  return NextResponse.json({ streamers: getStreamers() });
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const body = await request.json();
    const streamUrl = sanitizeProfileUrl(body?.stream_url);

    if (!streamUrl) {
      return NextResponse.json(
        { error: "Zadejte platnou URL adresu streamu (např. https://twitch.tv/jmeno)." },
        { status: 400 }
      );
    }

    const parsed = parseStreamUrl(streamUrl);
    const explicitPlatform =
      typeof body?.platform === "string" && VALID_PLATFORMS.has(body.platform)
        ? (body.platform as StreamPlatform)
        : parsed.platform;

    // Use provided name or automatically extract the channel name from the stream URL
    const name =
      typeof body?.name === "string" && body.name.trim()
        ? body.name.trim()
        : parsed.channelName;

    let avatarUrl = sanitizeLogoUrl(body?.avatar_url);
    let description =
      typeof body?.description === "string" ? body.description.trim() : "";
    let isLive =
      typeof body?.is_live === "boolean" ? body.is_live : false;

    // Auto-fetch Twitch avatar, live status, and stream title (or og:image for YouTube/Kick/other)
    if (explicitPlatform === "TWITCH") {
      const info = await fetchTwitchChannelInfo(parsed.channelName, streamUrl);
      if (info) {
        if (!avatarUrl && info.avatarUrl) avatarUrl = info.avatarUrl;
        if (!description && info.title) description = info.title;
        isLive = info.isLive;
      }
    } else if (!avatarUrl) {
      avatarUrl = await fetchGenericAvatar(streamUrl);
    }

    const streamer = createStreamer({
      name,
      stream_url: streamUrl,
      platform: explicitPlatform,
      avatar_url: avatarUrl,
      description,
      is_live: isLive,
    });

    return NextResponse.json({ streamer }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se přidat streamera." },
      { status: 400 }
    );
  }
}
