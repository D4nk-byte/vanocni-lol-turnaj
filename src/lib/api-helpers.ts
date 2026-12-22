import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "./auth";
import { ensureCloudHydrated } from "./db";

export async function requireAdminApi(): Promise<NextResponse | null> {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { error: "Neautorizovaný přístup. Přihlaste se jako správce." },
      { status: 401 }
    );
  }
  await ensureCloudHydrated(true);
  return null;
}

export function sanitizeProfileUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.toString();
  } catch {
    return "";
  }
}

export function sanitizeLogoUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Allow internal uploaded image paths served by /api/uploads/
  if (/^\/api\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return trimmed;
  }
  // Allow embedded base64 data URIs for persistent team/sponsor/streamer icons
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  return sanitizeProfileUrl(trimmed);
}
