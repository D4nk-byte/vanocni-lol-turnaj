import type { PlayerRank } from "./types";

const RANK_ORDER: Record<PlayerRank, number> = {
  UNRANKED: 0,
  IRON: 1,
  BRONZE: 2,
  SILVER: 3,
  GOLD: 4,
  PLATINUM: 5,
  EMERALD: 6,
  DIAMOND: 7,
  MASTER: 8,
  GRANDMASTER: 9,
  CHALLENGER: 10,
};

const VALID_RANKS = new Set<string>(Object.keys(RANK_ORDER));

function normalizeRank(raw: string | undefined | null): PlayerRank | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase().split(/\s+/)[0];
  if (VALID_RANKS.has(upper)) return upper as PlayerRank;
  return null;
}

function higherRank(a: PlayerRank, b: PlayerRank | null): PlayerRank {
  if (!b) return a;
  return (RANK_ORDER[b] ?? 0) > (RANK_ORDER[a] ?? 0) ? b : a;
}

export interface OpggLookupResult {
  found: boolean;
  profile_url: string;
  region: string;
  rank: PlayerRank;
  peak_rank: PlayerRank | null;
  details: string;
}

function parseRiotId(riotId: string, fallbackTag: string): { gameName: string; tagLine: string } | null {
  const cleaned = riotId.trim();
  if (!cleaned) return null;
  const hashIdx = cleaned.lastIndexOf("#");
  if (hashIdx > 0 && hashIdx < cleaned.length - 1) {
    const gameName = cleaned.slice(0, hashIdx).trim();
    const tagLine = cleaned.slice(hashIdx + 1).trim();
    if (gameName && tagLine) return { gameName, tagLine };
  }
  return { gameName: cleaned, tagLine: fallbackTag };
}

async function fetchOpggForRegion(
  gameName: string,
  tagLine: string,
  region: string
): Promise<OpggLookupResult | null> {
  const slug = encodeURIComponent(`${gameName}-${tagLine}`);
  const profileUrl = `https://op.gg/lol/summoners/${region}/${slug}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(profileUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const html = await res.text();
    if (!html || html.length < 5000) return null;

    // Check if summoner actually exists on this region
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    const title = titleMatch?.[1] ?? "";
    if (
      !title.toLowerCase().includes("summoner stats") &&
      !html.includes("rank_entries") &&
      !html.includes("SOLORANKED") &&
      !html.includes("FLEXRANKED")
    ) {
      return null;
    }

    const unescaped = html.replace(/\\"/g, '"');

    // 1) Current rank (highest of SoloQ & FlexQ)
    let currentRank: PlayerRank = "UNRANKED";

    // From OP.GG SEO/structured summary ("current SOLORANKED rank is diamond 3", etc.)
    for (const m of unescaped.matchAll(
      /current\s+(SOLORANKED|FLEXRANKED)\s+rank\s+is\s+([a-z]+)/gi
    )) {
      const r = normalizeRank(m[2]);
      if (r) currentRank = higherRank(currentRank, r);
    }

    // Also check current season "Top tier" badges rendered right before season history blocks
    let currentSeasonPeak: PlayerRank = currentRank;
    for (const m of unescaped.matchAll(
      /"children":"(Iron|Bronze|Silver|Gold|Platinum|Emerald|Diamond|Master|Grandmaster|Challenger)(?:\s+[1-4I]+)?"\}\],\["\$","span",null,\{"className":"text-xs text-gray-500","children":\["\d+"," LP"\]\}\]\]\}\]\},\["\$","span",null,\{"className":"[^"]*","children":"Top tier"\}/gi
    )) {
      const r = normalizeRank(m[1]);
      if (r) currentSeasonPeak = higherRank(currentSeasonPeak, r);
    }

    // 2) Historical season peaks (last 2 years = current year, year-1, year-2; fallback to all-time)
    const nowYear = new Date().getFullYear();
    const recentYears = new Set([
      String(nowYear),
      String(nowYear - 1),
      String(nowYear - 2),
      // Also include 2024/2025/2026 explicitly for current tournament window
      "2024",
      "2025",
      "2026",
    ]);

    let recentPeak: PlayerRank = currentSeasonPeak;
    let allTimePeak: PlayerRank = currentSeasonPeak;

    const seasonMatches = unescaped.matchAll(
      /\{"season":"([^"]+)","rank_entries":\{"high_rank_info":\{"tier":"([^"]*)","value":"([^"]*)"[^}]*\},"rank_info":\{"tier":"([^"]*)","value":"([^"]*)"/g
    );

    for (const m of seasonMatches) {
      const seasonLabel = m[1].trim();
      const highVal = normalizeRank(m[3]) ?? normalizeRank(m[2]);
      const endVal = normalizeRank(m[5]) ?? normalizeRank(m[4]);
      const seasonBest = higherRank(highVal ?? "UNRANKED", endVal);

      if (seasonBest !== "UNRANKED") {
        allTimePeak = higherRank(allTimePeak, seasonBest);
        const yearMatch = seasonLabel.match(/20\d{2}/);
        if (yearMatch && recentYears.has(yearMatch[0])) {
          recentPeak = higherRank(recentPeak, seasonBest);
        }
      }
    }

    const finalPeak = recentPeak !== "UNRANKED" ? recentPeak : allTimePeak;
    const peakRank: PlayerRank | null =
      finalPeak !== "UNRANKED" && finalPeak !== currentRank ? finalPeak : null;

    const details =
      peakRank
        ? `${region.toUpperCase()} • Akt: ${currentRank} • Peak: ${peakRank}`
        : `${region.toUpperCase()} • Akt: ${currentRank}`;

    return {
      found: true,
      profile_url: res.url || profileUrl,
      region,
      rank: currentRank,
      peak_rank: peakRank,
      details,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupPlayerOnOpgg(
  riotId: string,
  preferredRegion?: string
): Promise<OpggLookupResult | null> {
  const defaultRegion = (preferredRegion || "eune").toLowerCase();
  const fallbackTag = defaultRegion === "euw" ? "EUW" : "EUNE";
  const parsed = parseRiotId(riotId, fallbackTag);
  if (!parsed) return null;

  const regionsToTry =
    defaultRegion === "euw" ? ["euw", "eune"] : ["eune", "euw"];

  for (const region of regionsToTry) {
    const result = await fetchOpggForRegion(
      parsed.gameName,
      parsed.tagLine,
      region
    );
    if (result) return result;
  }

  return null;
}
