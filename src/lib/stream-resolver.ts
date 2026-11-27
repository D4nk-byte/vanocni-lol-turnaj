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

interface TwitchLiveCacheEntry {
  isLive: boolean;
  avatarUrl: string;
  title: string;
  checkedAt: number;
}

const CACHE_TTL_MS = 60_000; // 60 seconds
const twitchCache = new Map<string, TwitchLiveCacheEntry>();

async function fetchTextWithTimeout(url: string, timeoutMs = 2500): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.text()).trim();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTwitchChannelInfo(
  channel: string
): Promise<{ isLive: boolean; avatarUrl: string; title: string } | null> {
  const clean = channel.toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (!clean) return null;

  const cached = twitchCache.get(clean);
  if (cached && Date.now() - cached.checkedAt < CACHE_TTL_MS) {
    return {
      isLive: cached.isLive,
      avatarUrl: cached.avatarUrl,
      title: cached.title,
    };
  }

  const [uptime, avatar, title] = await Promise.all([
    fetchTextWithTimeout(`https://decapi.me/twitch/uptime/${clean}`),
    fetchTextWithTimeout(`https://decapi.me/twitch/avatar/${clean}`),
    fetchTextWithTimeout(`https://decapi.me/twitch/title/${clean}`),
  ]);

  if (uptime === null && avatar === null) return null;

  const isLive =
    uptime !== null &&
    uptime.length > 0 &&
    !uptime.toLowerCase().includes("offline") &&
    !uptime.toLowerCase().includes("not found") &&
    !uptime.toLowerCase().includes("error");

  const avatarUrl =
    avatar && /^https?:\/\//i.test(avatar) ? avatar : "";

  const cleanTitle =
    title &&
    !title.toLowerCase().includes("not found") &&
    !title.toLowerCase().includes("error")
      ? title
      : "";

  const entry: TwitchLiveCacheEntry = {
    isLive,
    avatarUrl,
    title: cleanTitle,
    checkedAt: Date.now(),
  };
  twitchCache.set(clean, entry);
  return { isLive, avatarUrl, title: cleanTitle };
}

/**
 * Automatically enriches Twitch streamers with real-time LIVE status,
 * real Twitch avatar, and stream title (cached 60s so page loads stay fast).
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
        const info = await fetchTwitchChannelInfo(parsed.channelName);
        if (info) {
          return {
            ...s,
            name: displayName,
            is_live: info.isLive,
            avatar_url: s.avatar_url || info.avatarUrl,
            description: s.description || info.title,
          };
        }
      }

      return { ...s, name: displayName };
    })
  );

  // Sort LIVE streamers first
  enriched.sort((a, b) => Number(b.is_live) - Number(a.is_live) || a.sort_order - b.sort_order);
  return enriched;
}
