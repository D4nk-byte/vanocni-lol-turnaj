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

const CACHE_TTL_MS = 60_000;
const streamCache = new Map<string, StreamCacheEntry>();

async function fetchTextWithTimeout(
  url: string,
  timeoutMs = 5000
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; VanocniLoLTurnajBot/1.0; +https://github.com)",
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

/**
 * Extracts <meta property="og:image" content="..."> or twitter:image from any page HTML.
 * Works across Twitch, YouTube, Kick, and most streaming platforms.
 */
export async function fetchOgImage(pageUrl: string): Promise<string> {
  const html = await fetchTextWithTimeout(pageUrl, 5000);
  if (!html) return "";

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

export async function fetchTwitchChannelInfo(
  channel: string,
  streamUrl?: string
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
      isLive: Boolean(cached.isLive),
      avatarUrl: cached.avatarUrl,
      title: cached.title,
    };
  }

  const [uptime, decapiAvatar, title] = await Promise.all([
    fetchTextWithTimeout(`https://decapi.me/twitch/uptime/${clean}`, 5000),
    fetchTextWithTimeout(`https://decapi.me/twitch/avatar/${clean}`, 5000),
    fetchTextWithTimeout(`https://decapi.me/twitch/title/${clean}`, 5000),
  ]);

  let avatarUrl =
    decapiAvatar && /^https?:\/\//i.test(decapiAvatar) ? decapiAvatar : "";

  // Fallback directly to Twitch's own og:image if decapi timed out or returned non-URL
  if (!avatarUrl) {
    avatarUrl = await fetchOgImage(
      streamUrl || `https://www.twitch.tv/${clean}`
    );
  }

  if (uptime === null && !avatarUrl) return null;

  const isLive =
    uptime !== null &&
    uptime.length > 0 &&
    !uptime.toLowerCase().includes("offline") &&
    !uptime.toLowerCase().includes("not found") &&
    !uptime.toLowerCase().includes("error");

  const cleanTitle =
    title &&
    !title.toLowerCase().includes("not found") &&
    !title.toLowerCase().includes("error")
      ? title
      : "";

  streamCache.set(cacheKey, {
    isLive,
    avatarUrl,
    title: cleanTitle,
    checkedAt: Date.now(),
  });

  return { isLive, avatarUrl, title: cleanTitle };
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
 * Automatically enriches streamers with real-time Twitch LIVE status,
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
          s.stream_url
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
