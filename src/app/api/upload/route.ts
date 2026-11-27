import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/api-helpers";

const ALLOWED_TYPES = new Set<string>([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

const MAX_BYTES = 512 * 1024; // 512 KB (stored as persistent base64 data URI so it survives cloud restarts!)

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Nebyl vybrán žádný soubor." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Podporované formáty jsou PNG, JPG, WEBP, GIF a SVG." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Obrázek je příliš velký (maximum pro ikonku je 512 KB)." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;

    return NextResponse.json({ url: dataUrl }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Nahrání obrázku se nezdařilo." },
      { status: 500 }
    );
  }
}
