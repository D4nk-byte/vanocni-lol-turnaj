import { NextRequest, NextResponse } from "next/server";
import { getPageBySlug, updatePage } from "@/lib/db";
import { requireAdminApi } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

function isValidSlug(slug: string): slug is "informace" | "pravidla" {
  return slug === "informace" || slug === "pravidla";
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: "Stránka nebyla nalezena." }, { status: 404 });
  }
  return NextResponse.json(
    { page: getPageBySlug(slug) },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return NextResponse.json({ error: "Neplatná stránka." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const updated = updatePage(slug, {
      title: typeof body?.title === "string" ? body.title : undefined,
      subtitle: typeof body?.subtitle === "string" ? body.subtitle : undefined,
      content: typeof body?.content === "string" ? body.content : undefined,
    });
    return NextResponse.json({ page: updated });
  } catch {
    return NextResponse.json(
      { error: "Nepodařilo se uložit obsah stránky." },
      { status: 400 }
    );
  }
}
