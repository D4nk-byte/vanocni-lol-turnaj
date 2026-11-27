import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getAdminCookieOptions,
  MAX_FAILED_LOGIN_ATTEMPTS,
  verifyPassword,
} from "@/lib/auth";
import {
  getLoginSecurity,
  recordFailedLogin,
  resetLoginFailures,
} from "@/lib/db";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-client";
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const security = getLoginSecurity(ip);

    if (
      security &&
      (security.locked === 1 ||
        security.failed_attempts >= MAX_FAILED_LOGIN_ATTEMPTS)
    ) {
      return NextResponse.json(
        {
          error:
            "Přístup byl trvale zablokován po 10 neúspěšných pokusech o přihlášení.",
          locked: true,
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const password = typeof body?.password === "string" ? body.password : "";

    if (!password || !verifyPassword(password)) {
      const updated = recordFailedLogin(ip, MAX_FAILED_LOGIN_ATTEMPTS);
      if (updated.locked === 1) {
        return NextResponse.json(
          {
            error:
              "Přístup byl trvale zablokován po 10 neúspěšných pokusech o přihlášení.",
            locked: true,
          },
          { status: 403 }
        );
      }

      const remaining = Math.max(
        0,
        MAX_FAILED_LOGIN_ATTEMPTS - updated.failed_attempts
      );
      return NextResponse.json(
        {
          error: `Neplatný přístupový token. Zbývající pokusy: ${remaining} z ${MAX_FAILED_LOGIN_ATTEMPTS}.`,
          remainingAttempts: remaining,
        },
        { status: 401 }
      );
    }

    resetLoginFailures(ip);

    const token = createSessionToken();
    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    const response = NextResponse.json({ authenticated: true });
    response.cookies.set({
      ...getAdminCookieOptions(isHttps),
      value: token,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Neplatný požadavek." },
      { status: 400 }
    );
  }
}
