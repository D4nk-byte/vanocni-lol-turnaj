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
  flex_rank: PlayerRank | null;
  flex_peak_rank: PlayerRank | null;
  details: string;
}

function parseRiotId(
  riotId: string,
  fallbackTag: string
): { gameName: string; tagLine: string } | null {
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

function extractQueueBlock(
  unescaped: string,
  blockMatch: RegExpMatchArray | undefined,
  seoQueueRank: PlayerRank | null,
  peakYears: number
): { current: PlayerRank; peak: PlayerRank | null } {
  let current: PlayerRank = seoQueueRank ?? "UNRANKED";
  let currentSeasonTop: PlayerRank = current;

  if (!blockMatch || blockMatch.index === undefined) {
    return {
      current,
      peak: null,
    };
  }

  const pre = unescaped.slice(Math.max(0, blockMatch.index - 1400), blockMatch.index);

  // Extract rank label from the queue card header right before the season history block
  const strongs = [
    ...pre.matchAll(
      /"children":"(Iron|Bronze|Silver|Gold|Platinum|Emerald|Diamond|Master|Grandmaster|Challenger|Unranked)(?:\s+[1-4I]+)?"/gi
    ),
  ].map((m) => normalizeRank(m[1]));

  const lastStrong = strongs[strongs.length - 1] ?? null;
  if (lastStrong) {
    if (current === "UNRANKED") {
      current = lastStrong;
    }
    currentSeasonTop = higherRank(currentSeasonTop, lastStrong);
  }

  // Build allowed year window (peakYears === 0 => all-time)
  const nowYear = new Date().getFullYear();
  const minYear = peakYears > 0 ? nowYear - peakYears : 0;

  let windowPeak: PlayerRank = currentSeasonTop;
  let allTimePeak: PlayerRank = currentSeasonTop;

  for (const m of blockMatch[1].matchAll(
    /"season":"([^"]+)","rank_entries":\{"high_rank_info":\{"tier":"([^"]*)","value":"([^"]*)"[^}]*\},"rank_info":\{"tier":"([^"]*)","value":"([^"]*)"/g
  )) {
    const seasonLabel = m[1].trim();
    const highVal = normalizeRank(m[3]) ?? normalizeRank(m[2]);
    const endVal = normalizeRank(m[5]) ?? normalizeRank(m[4]);
    const seasonBest = higherRank(highVal ?? "UNRANKED", endVal);

    if (seasonBest !== "UNRANKED") {
      allTimePeak = higherRank(allTimePeak, seasonBest);
      if (peakYears === 0) {
        windowPeak = higherRank(windowPeak, seasonBest);
      } else {
        const yearMatch = seasonLabel.match(/20\d{2}/);
        if (yearMatch && Number(yearMatch[0]) >= minYear) {
          windowPeak = higherRank(windowPeak, seasonBest);
        }
      }
    }
  }

  const finalPeak = windowPeak !== "UNRANKED" ? windowPeak : allTimePeak;
  const peak: PlayerRank | null =
    finalPeak !== "UNRANKED" && finalPeak !== current ? finalPeak : null;

  return { current, peak };
}

async function fetchOpggForRegion(
  gameName: string,
  tagLine: string,
  region: string,
  peakYears: number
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

    // Parse SEO current rank hints per queue
    let seoSolo: PlayerRank | null = null;
    let seoFlex: PlayerRank | null = null;
    for (const m of unescaped.matchAll(
      /current\s+(SOLORANKED|FLEXRANKED)\s+rank\s+is\s+([a-z]+)/gi
    )) {
      const r = normalizeRank(m[2]);
      if (!r) continue;
      if (m[1].toUpperCase() === "SOLORANKED") seoSolo = r;
      if (m[1].toUpperCase() === "FLEXRANKED") seoFlex = r;
    }

    // OP.GG renders 2 season history blocks: [0] = Solo/Duo, [1] = Flex
    const blocks = [...unescaped.matchAll(/"data":(\[\{"season":[^\]]+\}\])/g)];

    const solo = extractQueueBlock(unescaped, blocks[0], seoSolo, peakYears);
    const flex = extractQueueBlock(unescaped, blocks[1], seoFlex, peakYears);

    const flexRank: PlayerRank | null =
      flex.current !== "UNRANKED" ? flex.current : null;
    const flexPeakRank: PlayerRank | null = flex.peak;

    const parts = [region.toUpperCase()];
    parts.push(
      solo.peak ? `Solo: ${solo.current} (Peak ${solo.peak})` : `Solo: ${solo.current}`
    );
    if (flexRank || flexPeakRank) {
      parts.push(
        flexPeakRank
          ? `Flex: ${flexRank ?? "UNRANKED"} (Peak ${flexPeakRank})`
          : `Flex: ${flexRank}`
      );
    }

    return {
      found: true,
      profile_url: res.url || profileUrl,
      region,
      rank: solo.current,
      peak_rank: solo.peak,
      flex_rank: flexRank,
      flex_peak_rank: flexPeakRank,
      details: parts.join(" • "),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupPlayerOnOpgg(
  riotId: string,
  preferredRegion?: string,
  peakYears = 2
): Promise<OpggLookupResult | null> {
  const defaultRegion = (preferredRegion || "eune").toLowerCase();
  const fallbackTag = defaultRegion === "euw" ? "EUW" : "EUNE";
  const parsed = parseRiotId(riotId, fallbackTag);
  if (!parsed) return null;

  const safeYears = Number.isFinite(peakYears)
    ? Math.max(0, Math.round(peakYears))
    : 2;
  const regionsToTry =
    defaultRegion === "euw" ? ["euw", "eune"] : ["eune", "euw"];

  for (const region of regionsToTry) {
    const result = await fetchOpggForRegion(
      parsed.gameName,
      parsed.tagLine,
      region,
      safeYears
    );
    if (result) return result;
  }

  return null;
}
