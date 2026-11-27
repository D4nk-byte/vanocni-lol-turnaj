import type { Streamer, StreamPlatform } from "./types";

export function parseStreamUrl(rawUrl: string): {
  channelName: string;
  platform: StreamPlatform;
} {
  try {
    const withProtocol = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const url = new URL(withProtocol);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();
    const segments = url.pathname
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean);

    if (host.includes("twitch.tv")) {
      const ch = segments[0] || host;
      return { channelName: ch, platform: "TWITCH" };
    }
    if (host.includes("kick.com")) {
      const ch = segments[0] || host;
      return { channelName: ch, platform: "KICK" };
    }
    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      const first = segments[0] || "";
      if (first.startsWith("@")) {
        return { channelName: first.slice(1), platform: "YOUTUBE" };
      }
      if (
        (first === "c" || first === "channel" || first === "user") &&
        segments[1]
      ) {
        return { channelName: segments[1], platform: "YOUTUBE" };
      }
      return { channelName: first || "YouTube", platform: "YOUTUBE" };
    }
    return { channelName: segments[0] || host, platform: "OTHER" };
  } catch {
    return { channelName: rawUrl.trim(), platform: "OTHER" };
  }
}

interface StreamCacheEntry {
  isLive: boolean | null;
  avatarUrl: string;
  title: string;
  checkedAt: number;
}

const CACHE_TTL_MS = 90_000; // 90 seconds to avoid rate-limit flickering
const streamCache = new Map<string, StreamCacheEntry>();

async function fetchTextWithTimeout(
  url: string,
  timeoutMs = 5500
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,text/plain,*/*",
      },
    });
    if (!res.ok) return null;
    return (await res.text()).trim();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractOgImageFromHtml(html: string): string {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i,
    /<meta[^>]+content=["'](https?:\/\/[^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i,
  ];
  for (const rx of patterns) {
    const match = html.match(rx);
    if (match?.[1]) {
      return match[1].replace(/&amp;/g, "&");
    }
  }
  return "";
}

export async function fetchOgImage(pageUrl: string): Promise<string> {
  const html = await fetchTextWithTimeout(pageUrl, 5500);
  if (!html) return "";
  return extractOgImageFromHtml(html);
}

/**
 * Reliable Twitch live status, avatar, and title detection:
 * 1. Fetches Twitch channel HTML directly ("isLiveBroadcast":true + og:image) — no 3rd party rate limits.
 * 2. Cross-checks / falls back to decapi.me if needed.
 * 3. Never flips a streamer to Offline on transient network errors or timeouts!
 */
export async function fetchTwitchChannelInfo(
  channel: string,
  streamUrl?: string,
  fallbackIsLive?: boolean
): Promise<{ isLive: boolean; avatarUrl: string; title: string } | null> {
  const clean = channel.toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (!clean) return null;

  const cacheKey = `twitch:${clean}`;
  const cached = streamCache.get(cacheKey);
  if (
    cached &&
    Date.now() - cached.checkedAt < CACHE_TTL_MS &&
    cached.avatarUrl !== ""
  ) {
    return {
      isLive: cached.isLive ?? fallbackIsLive ?? false,
      avatarUrl: cached.avatarUrl,
      title: cached.title,
    };
  }

  const twitchUrl = streamUrl || `https://www.twitch.tv/${clean}`;
  const [twitchHtml, decapiUptime, decapiTitle] = await Promise.all([
    fetchTextWithTimeout(twitchUrl, 5500),
    fetchTextWithTimeout(`https://decapi.me/twitch/uptime/${clean}`, 4500),
    fetchTextWithTimeout(`https://decapi.me/twitch/title/${clean}`, 4500),
  ]);

  // 1. Determine live status with explicit 3-state logic (true / false / unknown)
  let detectedLive: boolean | null = null;

  if (twitchHtml && twitchHtml.includes('"isLiveBroadcast":true')) {
    detectedLive = true;
  } else if (decapiUptime !== null && decapiUptime.length > 0) {
    const lower = decapiUptime.toLowerCase();
    if (lower.includes("offline")) {
      detectedLive = false;
    } else if (
      !lower.includes("not found") &&
      !lower.includes("error") &&
      !lower.includes("too many") &&
      !lower.includes("rate limit") &&
      !lower.includes("<!doctype") &&
      !lower.includes("<html")
    ) {
      // Valid uptime string like "2 hours, 15 minutes"
      detectedLive = true;
    }
  } else if (twitchHtml && twitchHtml.includes("og:title")) {
    // Valid Twitch page loaded and did NOT contain isLiveBroadcast:true
    detectedLive = false;
  }

  // If network checks were inconclusive (null), preserve last known state so it never flickers offline!
  const finalIsLive =
    detectedLive !== null
      ? detectedLive
      : cached?.isLive ?? fallbackIsLive ?? false;

  // 2. Avatar: Twitch HTML og:image first, then decapi fallback, then cached
  let avatarUrl = twitchHtml ? extractOgImageFromHtml(twitchHtml) : "";
  if (!avatarUrl) {
    const decapiAvatar = await fetchTextWithTimeout(
      `https://decapi.me/twitch/avatar/${clean}`,
      4500
    );
    if (decapiAvatar && /^https?:\/\//i.test(decapiAvatar)) {
      avatarUrl = decapiAvatar;
    }
  }
  if (!avatarUrl && cached?.avatarUrl) {
    avatarUrl = cached.avatarUrl;
  }

  // 3. Title
  const cleanTitle =
    decapiTitle &&
    !decapiTitle.toLowerCase().includes("not found") &&
    !decapiTitle.toLowerCase().includes("error") &&
    !decapiTitle.toLowerCase().includes("<!doctype")
      ? decapiTitle
      : cached?.title || "";

  streamCache.set(cacheKey, {
    isLive: finalIsLive,
    avatarUrl,
    title: cleanTitle,
    checkedAt: Date.now(),
  });

  return { isLive: finalIsLive, avatarUrl, title: cleanTitle };
}

export async function fetchGenericAvatar(streamUrl: string): Promise<string> {
  const cacheKey = `og:${streamUrl}`;
  const cached = streamCache.get(cacheKey);
  if (cached && Date.now() - cached.checkedAt < CACHE_TTL_MS * 10) {
    return cached.avatarUrl;
  }
  const avatarUrl = await fetchOgImage(streamUrl);
  streamCache.set(cacheKey, {
    isLive: null,
    avatarUrl,
    title: "",
    checkedAt: Date.now(),
  });
  return avatarUrl;
}

/**
 * Automatically enriches streamers with reliable Twitch LIVE status,
 * channel avatar (Twitch / YouTube / Kick / any site via og:image), and stream title.
 */
export async function enrichStreamersLiveStatus(
  streamers: Streamer[]
): Promise<Streamer[]> {
  if (!streamers || streamers.length === 0) return [];

  const enriched = await Promise.all(
    streamers.map(async (s) => {
      const parsed = parseStreamUrl(s.stream_url);
      const displayName = s.name || parsed.channelName;

      if (s.platform === "TWITCH" || parsed.platform === "TWITCH") {
        const info = await fetchTwitchChannelInfo(
          parsed.channelName,
          s.stream_url,
          s.is_live
        );
        if (info) {
          return {
            ...s,
            name: displayName,
            is_live: info.isLive,
            avatar_url: s.avatar_url || info.avatarUrl,
            description: s.description || info.title,
          };
        }
      } else if (!s.avatar_url) {
        const avatar = await fetchGenericAvatar(s.stream_url);
        if (avatar) {
          return { ...s, name: displayName, avatar_url: avatar };
        }
      }

      return { ...s, name: displayName };
    })
  );

  enriched.sort(
    (a, b) => Number(b.is_live) - Number(a.is_live) || a.sort_order - b.sort_order
  );
  return enriched;
}
