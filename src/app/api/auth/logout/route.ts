import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, getAdminCookieOptions } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://");

  const response = NextResponse.json({ authenticated: false });
  response.cookies.set({
    ...getAdminCookieOptions(isHttps),
    name: ADMIN_COOKIE_NAME,
    value: "",
    maxAge: 0,
  });
  return response;
}
