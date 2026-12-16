import type { PlayerRank } from "./types";

const RANK_ORDER: Record<PlayerRank, number> = {
  UNRANKED: 0,
  IRON: 1,
  BRONZE: 2,
  SILVER: 3,
  GOLD: 4,
  PLATINUM: 5,
  EMERALD: 6,
  DIAMOND_4_3: 7,
  DIAMOND_2_1: 8,
  MASTER_0_99: 9,
  MASTER_100_299: 10,
  MASTER_300_499: 11,
  GRANDMASTER: 12,
  CHALLENGER: 13,
};

const VALID_RANKS = new Set<string>(Object.keys(RANK_ORDER));

function masterTierFromLp(lp?: number | null): PlayerRank {
  if (typeof lp === "number" && Number.isFinite(lp)) {
    if (lp >= 300) return "MASTER_300_499";
    if (lp >= 100) return "MASTER_100_299";
  }
  return "MASTER_0_99";
}

function normalizeRank(
  raw: string | undefined | null,
  lp?: number | null
): PlayerRank | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;

  // Handle Master with optional LP (e.g. "MASTER", "MASTER 250LP", "MASTER_100_299")
  if (cleaned === "MASTER_300_499") return "MASTER_300_499";
  if (cleaned === "MASTER_100_299") return "MASTER_100_299";
  if (cleaned === "MASTER_0_99") return "MASTER_0_99";
  if (cleaned.startsWith("MASTER")) {
    const inlineLpMatch = cleaned.match(/(\d+)\s*LP/);
    const parsedLp = inlineLpMatch ? Number(inlineLpMatch[1]) : lp;
    return masterTierFromLp(parsedLp);
  }

  // Handle Diamond with division: "Diamond 1", "Diamond 2", "Diamond II", "D1", "D2", "DIAMOND_2_1", etc.
  const diaMatch = cleaned.match(
    /^(?:DIAMOND|DIA|D)(?:[\s_-]*(IV|III|II|I|[1-4]|4_3|3_4|2_1|1_2))?$/
  );
  if (diaMatch) {
    const div = diaMatch[1];
    if (div === "1" || div === "2" || div === "I" || div === "II" || div === "2_1" || div === "1_2") {
      return "DIAMOND_2_1";
    }
    return "DIAMOND_4_3";
  }

  const firstWord = cleaned.split(/\s+/)[0];
  if (firstWord === "DIAMOND") {
    // Check second token if any (e.g. "DIAMOND 2 50LP")
    const second = cleaned.split(/\s+/)[1];
    if (second === "1" || second === "2" || second === "I" || second === "II") {
      return "DIAMOND_2_1";
    }
    return "DIAMOND_4_3";
  }

  if (VALID_RANKS.has(firstWord)) return firstWord as PlayerRank;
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
  peak_is_all_time: boolean;
  details: string;
}

interface ParsedQueueData {
  current: PlayerRank;
  windowPeak: PlayerRank;
  allTimePeak: PlayerRank;
  hasWindowGames: boolean;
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

/**
 * Extracts current rank, current-season "Top tier" peak, and season history
 * from a single OP.GG queue card section ("Ranked Solo/Duo" or "Ranked Flex").
 */
function parseQueueSection(
  section: string,
  seoQueueRank: PlayerRank | null,
  peakYears: number
): ParsedQueueData {
  // 1. Find the season history array inside this queue card
  const blockMatch = section.match(/"data":(\[\{"season":[^\]]+\}\])/);
  const headerPart =
    blockMatch && blockMatch.index !== undefined
      ? section.slice(0, blockMatch.index)
      : section.slice(0, 3500);

  // 2. Parse rank tokens in the queue card header:
  //    - 1st rank token after "Ranked Solo/Duo" / "Ranked Flex" is ALWAYS the CURRENT rank.
  //    - If "Top tier" is present, the rank token right before "Top tier" is the CURRENT SEASON peak.
  const rankTokens = [
    ...headerPart.matchAll(
      /"children":"((?:Iron|Bronze|Silver|Gold|Platinum|Emerald|Diamond|Master|Grandmaster|Challenger|Unranked)(?:\s+(?:[1-4]|IV|III|II|I))?)"/gi
    ),
  ];

  function extractNearbyLp(pos: number): number | null {
    const slice = headerPart.slice(pos, pos + 260);
    const lpMatch =
      slice.match(/"children":\[(\d+)," LP"\]/i) ??
      slice.match(/"children":"(\d+)\s*LP"/i) ??
      slice.match(/\b(\d{1,4})\s*LP\b/i);
    return lpMatch ? Number(lpMatch[1]) : null;
  }

  let current: PlayerRank = "UNRANKED";
  if (rankTokens.length > 0) {
    const lp =
      rankTokens[0].index !== undefined
        ? extractNearbyLp(rankTokens[0].index)
        : null;
    const first = normalizeRank(rankTokens[0][1], lp);
    if (first) current = first;
  }
  // Fallback to SEO hint only if header didn't yield a rank
  if (current === "UNRANKED" && seoQueueRank && seoQueueRank !== "UNRANKED") {
    current = seoQueueRank;
  }

  let currentSeasonTop: PlayerRank = current;
  const topTierIdx = headerPart.indexOf('"children":"Top tier"');
  if (topTierIdx > 0) {
    // Take the last rank token that appeared BEFORE "Top tier"
    let beforeTop: PlayerRank | null = null;
    for (const rt of rankTokens) {
      if (rt.index !== undefined && rt.index < topTierIdx) {
        const lp = extractNearbyLp(rt.index);
        const norm = normalizeRank(rt[1], lp);
        if (norm && norm !== "UNRANKED") beforeTop = norm;
      }
    }
    if (beforeTop) {
      currentSeasonTop = higherRank(currentSeasonTop, beforeTop);
    }
  }

  // 3. Parse historical seasons in this queue
  const nowYear = new Date().getFullYear();
  const minYear = peakYears > 0 ? nowYear - peakYears : 0;

  let windowPeak: PlayerRank = currentSeasonTop;
  let allTimePeak: PlayerRank = currentSeasonTop;
  let hasWindowGames = current !== "UNRANKED" || currentSeasonTop !== "UNRANKED";

  function parseEntryInfo(rawObj: string): PlayerRank | null {
    const tierM = rawObj.match(/"tier":"([^"]*)"/);
    const valM = rawObj.match(/"value":"([^"]*)"/);
    const lpM = rawObj.match(/"lp":"?(\d+)"?/);
    const lp = lpM ? Number(lpM[1]) : null;
    // Prefer "tier" (which includes division like "diamond 2") over "value" ("DIAMOND")
    return normalizeRank(tierM?.[1], lp) ?? normalizeRank(valM?.[1], lp);
  }

  if (blockMatch?.[1]) {
    for (const m of blockMatch[1].matchAll(
      /"season":"([^"]+)","rank_entries":\{"high_rank_info":\{([^}]*)\},"rank_info":\{([^}]*)\}/g
    )) {
      const seasonLabel = m[1].trim();
      const highVal = parseEntryInfo(m[2]);
      const endVal = parseEntryInfo(m[3]);
      const seasonBest = higherRank(highVal ?? "UNRANKED", endVal);

      if (seasonBest !== "UNRANKED") {
        allTimePeak = higherRank(allTimePeak, seasonBest);
        if (peakYears === 0) {
          windowPeak = higherRank(windowPeak, seasonBest);
          hasWindowGames = true;
        } else {
          const yearMatch = seasonLabel.match(/20\d{2}/);
          if (yearMatch && Number(yearMatch[0]) >= minYear) {
            windowPeak = higherRank(windowPeak, seasonBest);
            hasWindowGames = true;
          }
        }
      }
    }
  }

  return { current, windowPeak, allTimePeak, hasWindowGames };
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

    // Parse SEO current rank hints per queue (fallback)
    let seoSolo: PlayerRank | null = null;
    let seoFlex: PlayerRank | null = null;
    for (const m of unescaped.matchAll(
      /current\s+(SOLORANKED|FLEXRANKED)\s+rank\s+is\s+([a-z]+(?:\s+(?:[1-4]|IV|III|II|I))?)/gi
    )) {
      const r = normalizeRank(m[2]);
      if (!r) continue;
      if (m[1].toUpperCase() === "SOLORANKED") seoSolo = r;
      if (m[1].toUpperCase() === "FLEXRANKED") seoFlex = r;
    }

    // Locate the exact Solo/Duo and Flex card sections by their OP.GG headers
    const soloHeaderIdx = unescaped.indexOf('"children":"Ranked Solo/Duo"');
    const flexHeaderIdx = unescaped.indexOf('"children":"Ranked Flex"');

    let soloSection = "";
    let flexSection = "";

    if (soloHeaderIdx >= 0) {
      const end =
        flexHeaderIdx > soloHeaderIdx
          ? flexHeaderIdx
          : Math.min(unescaped.length, soloHeaderIdx + 12000);
      soloSection = unescaped.slice(soloHeaderIdx, end);
    }

    if (flexHeaderIdx >= 0) {
      const end =
        soloHeaderIdx > flexHeaderIdx
          ? soloHeaderIdx
          : Math.min(unescaped.length, flexHeaderIdx + 12000);
      flexSection = unescaped.slice(flexHeaderIdx, end);
    }

    const solo = soloSection
      ? parseQueueSection(soloSection, seoSolo, peakYears)
      : {
          current: seoSolo ?? ("UNRANKED" as PlayerRank),
          windowPeak: seoSolo ?? ("UNRANKED" as PlayerRank),
          allTimePeak: seoSolo ?? ("UNRANKED" as PlayerRank),
          hasWindowGames: Boolean(seoSolo && seoSolo !== "UNRANKED"),
        };

    const flex = flexSection
      ? parseQueueSection(flexSection, seoFlex, peakYears)
      : {
          current: seoFlex ?? ("UNRANKED" as PlayerRank),
          windowPeak: seoFlex ?? ("UNRANKED" as PlayerRank),
          allTimePeak: seoFlex ?? ("UNRANKED" as PlayerRank),
          hasWindowGames: Boolean(seoFlex && seoFlex !== "UNRANKED"),
        };

    // Determine whether the player has ANY ranked activity in the configured peakYears window
    const hasRecentActivity = solo.hasWindowGames || flex.hasWindowGames;
    const peakIsAllTime =
      !hasRecentActivity &&
      (solo.allTimePeak !== "UNRANKED" || flex.allTimePeak !== "UNRANKED");

    const soloPeakRaw = peakIsAllTime ? solo.allTimePeak : solo.windowPeak;
    const flexPeakRaw = peakIsAllTime ? flex.allTimePeak : flex.windowPeak;

    const soloPeak: PlayerRank | null =
      soloPeakRaw !== "UNRANKED" && soloPeakRaw !== solo.current
        ? soloPeakRaw
        : null;
    const flexRank: PlayerRank | null =
      flex.current !== "UNRANKED" ? flex.current : null;
    const flexPeak: PlayerRank | null =
      flexPeakRaw !== "UNRANKED" && flexPeakRaw !== flex.current
        ? flexPeakRaw
        : null;

    const parts = [region.toUpperCase()];
    parts.push(
      soloPeak
        ? `Solo: ${solo.current} (Peak ${soloPeak}${peakIsAllTime ? " all-time" : ""})`
        : `Solo: ${solo.current}`
    );
    if (flexRank || flexPeak) {
      parts.push(
        flexPeak
          ? `Flex: ${flexRank ?? "UNRANKED"} (Peak ${flexPeak}${peakIsAllTime ? " all-time" : ""})`
          : `Flex: ${flexRank}`
      );
    }

    return {
      found: true,
      profile_url: res.url || profileUrl,
      region,
      rank: solo.current,
      peak_rank: soloPeak,
      flex_rank: flexRank,
      flex_peak_rank: flexPeak,
      peak_is_all_time: peakIsAllTime,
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

  const tagUpper = parsed.tagLine.toUpperCase();
  const preferEuw =
    defaultRegion === "euw" || tagUpper === "EUW" || tagUpper === "EUW1";
  const regionsToTry = preferEuw ? ["euw", "eune"] : ["eune", "euw"];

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
