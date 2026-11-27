import { NextRequest, NextResponse } from "next/server";
import { deleteStreamer, updateStreamer } from "@/lib/db";
import {
  requireAdminApi,
  sanitizeLogoUrl,
  sanitizeProfileUrl,
} from "@/lib/api-helpers";
import type { StreamPlatform } from "@/lib/types";

const VALID_PLATFORMS = new Set<string>(["TWITCH", "YOUTUBE", "KICK", "OTHER"]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const streamerId = Number(id);
  if (!Number.isInteger(streamerId) || streamerId <= 0) {
    return NextResponse.json({ error: "Neplatné ID streamera." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const updated = updateStreamer(streamerId, {
      name: typeof body?.name === "string" ? body.name : undefined,
      stream_url:
        body?.stream_url !== undefined
          ? sanitizeProfileUrl(body.stream_url)
          : undefined,
      platform:
        typeof body?.platform === "string" && VALID_PLATFORMS.has(body.platform)
          ? (body.platform as StreamPlatform)
          : undefined,
      avatar_url:
        body?.avatar_url !== undefined
          ? sanitizeLogoUrl(body.avatar_url)
          : undefined,
      description:
        typeof body?.description === "string" ? body.description : undefined,
      is_live:
        typeof body?.is_live === "boolean" ? body.is_live : undefined,
      sort_order:
        typeof body?.sort_order === "number" ? body.sort_order : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Streamer nebyl nalezen." },
        { status: 404 }
      );
    }

    return NextResponse.json({ streamer: updated });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se upravit streamera." },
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
  const streamerId = Number(id);
  if (!Number.isInteger(streamerId) || streamerId <= 0) {
    return NextResponse.json({ error: "Neplatné ID streamera." }, { status: 400 });
  }

  const deleted = deleteStreamer(streamerId);
  if (!deleted) {
    return NextResponse.json(
      { error: "Streamer nebyl nalezen." },
      { status: 404 }
    );
  }

  return NextResponse.json({ deleted: true });
}
