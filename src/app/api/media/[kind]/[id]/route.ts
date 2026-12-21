import { NextRequest, NextResponse } from "next/server";
import { ensureCloudHydrated, getMediaDataUrl } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ kind: string; id: string }> }
) {
  const { kind, id } = await context.params;
  const numId = Number(id);
  if (
    !Number.isInteger(numId) ||
    numId <= 0 ||
    (kind !== "team" && kind !== "sponsor" && kind !== "streamer")
  ) {
    return new NextResponse("Not found", { status: 404 });
  }

  await ensureCloudHydrated();
  const dataUrl = getMediaDataUrl(kind, numId);
  if (!dataUrl || !dataUrl.startsWith("data:")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return new NextResponse("Invalid media", { status: 400 });
  }

  const mimeType = match[1];
  const buffer = Buffer.from(match[2], "base64");

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
