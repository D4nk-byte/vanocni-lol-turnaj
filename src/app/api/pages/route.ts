import { NextResponse } from "next/server";
import { getPages } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { pages: getPages() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
