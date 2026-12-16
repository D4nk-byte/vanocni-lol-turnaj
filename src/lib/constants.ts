import type {
  MatchStatus,
  Player,
  PlayerRank,
  PlayerRole,
  PublicTextsMap,
  RankPointsMap,
  Team,
  TournamentSettings,
} from "./types";

export const PLAYER_ROLES: { value: PlayerRole; label: string; shortLabel: string; order: number }[] = [
  { value: "TOP", label: "Top", shortLabel: "TOP", order: 1 },
  { value: "JUNGLE", label: "Jungle", shortLabel: "JGL", order: 2 },
  { value: "MID", label: "Mid", shortLabel: "MID", order: 3 },
  { value: "ADC", label: "ADC", shortLabel: "ADC", order: 4 },
  { value: "SUPPORT", label: "Support", shortLabel: "SUP", order: 5 },
  { value: "SUB", label: "Náhradník", shortLabel: "SUB", order: 6 },
];

export const ROLE_ORDER: Record<PlayerRole, number> = {
  TOP: 1,
  JUNGLE: 2,
  MID: 3,
  ADC: 4,
  SUPPORT: 5,
  SUB: 6,
};

export const ROLE_LABELS: Record<PlayerRole, string> = {
  TOP: "Top",
  JUNGLE: "Jungle",
  MID: "Mid",
  ADC: "ADC",
  SUPPORT: "Support",
  SUB: "Náhradník",
};

export interface RankMeta {
  value: PlayerRank;
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotColor: string;
}

export const PLAYER_RANKS: RankMeta[] = [
  {
    value: "UNRANKED",
    label: "Unranked",
    bgClass: "bg-slate-800/80",
    textClass: "text-slate-300",
    borderClass: "border-slate-600/60",
    dotColor: "#94A3B8",
  },
  {
    value: "IRON",
    label: "Iron",
    bgClass: "bg-stone-800/85",
    textClass: "text-stone-300",
    borderClass: "border-stone-500/60",
    dotColor: "#78716C",
  },
  {
    value: "BRONZE",
    label: "Bronze",
    bgClass: "bg-amber-950/85",
    textClass: "text-amber-300",
    borderClass: "border-amber-700/70",
    dotColor: "#B45309",
  },
  {
    value: "SILVER",
    label: "Silver",
    bgClass: "bg-slate-700/80",
    textClass: "text-slate-100",
    borderClass: "border-slate-400/60",
    dotColor: "#CBD5E1",
  },
  {
    value: "GOLD",
    label: "Gold",
    bgClass: "bg-yellow-950/80",
    textClass: "text-yellow-300",
    borderClass: "border-yellow-500/70",
    dotColor: "#EAB308",
  },
  {
    value: "PLATINUM",
    label: "Platinum",
    bgClass: "bg-cyan-950/80",
    textClass: "text-cyan-200",
    borderClass: "border-cyan-500/60",
    dotColor: "#22D3EE",
  },
  {
    value: "EMERALD",
    label: "Emerald",
    bgClass: "bg-emerald-950/80",
    textClass: "text-emerald-300",
    borderClass: "border-emerald-500/70",
    dotColor: "#10B981",
  },
  {
    value: "DIAMOND_4_3",
    label: "Diamond IV–III",
    bgClass: "bg-indigo-950/85",
    textClass: "text-indigo-200",
    borderClass: "border-indigo-400/70",
    dotColor: "#818CF8",
  },
  {
    value: "DIAMOND_2_1",
    label: "Diamond II–I",
    bgClass: "bg-blue-950/90",
    textClass: "text-sky-200",
    borderClass: "border-blue-400/80",
    dotColor: "#60A5FA",
  },
  {
    value: "MASTER_0_99",
    label: "Master 0–99 LP",
    bgClass: "bg-purple-950/85",
    textClass: "text-purple-200",
    borderClass: "border-purple-400/70",
    dotColor: "#C084FC",
  },
  {
    value: "MASTER_100_299",
    label: "Master 100–299 LP",
    bgClass: "bg-fuchsia-950/85",
    textClass: "text-fuchsia-200",
    borderClass: "border-fuchsia-400/75",
    dotColor: "#E879F9",
  },
  {
    value: "MASTER_300_499",
    label: "Master 300–499 LP",
    bgClass: "bg-pink-950/85",
    textClass: "text-pink-200",
    borderClass: "border-pink-400/80",
    dotColor: "#F472B6",
  },
  {
    value: "GRANDMASTER",
    label: "Grandmaster",
    bgClass: "bg-rose-950/85",
    textClass: "text-rose-200",
    borderClass: "border-rose-500/70",
    dotColor: "#FB7185",
  },
  {
    value: "CHALLENGER",
    label: "Challenger",
    bgClass: "bg-gradient-to-r from-amber-500/25 via-sky-500/25 to-amber-500/25",
    textClass: "text-amber-200",
    borderClass: "border-amber-400/80",
    dotColor: "#F59E0B",
  },
];

export const RANK_MAP: Record<PlayerRank, RankMeta> = Object.fromEntries(
  PLAYER_RANKS.map((r) => [r.value, r])
) as Record<PlayerRank, RankMeta>;

export const MATCH_STATUS_META: Record<
  MatchStatus,
  { label: string; bgClass: string; textClass: string; borderClass: string }
> = {
  SCHEDULED: {
    label: "Plánováno",
    bgClass: "bg-slate-800/80",
    textClass: "text-slate-300",
    borderClass: "border-slate-600/60",
  },
  LIVE: {
    label: "Probíhá",
    bgClass: "bg-rose-500/20",
    textClass: "text-rose-300",
    borderClass: "border-rose-500/60",
  },
  FINISHED: {
    label: "Dohráno",
    bgClass: "bg-emerald-500/15",
    textClass: "text-emerald-300",
    borderClass: "border-emerald-500/50",
  },
};

export const TEAM_COLOR_PRESETS = [
  "#38BDF8",
  "#C89B3C",
  "#A855F7",
  "#EF4444",
  "#10B981",
  "#F59E0B",
  "#EC4899",
  "#6366F1",
];

export function getRoundLabel(round: number, totalRounds: number): string {
  const remaining = totalRounds - round;
  if (remaining === 0) return "Finále";
  if (remaining === 1) return "Semifinále";
  if (remaining === 2) return "Čtvrtfinále";
  if (remaining === 3) return "Osmifinále";
  return `${round}. kolo`;
}

export const DEFAULT_RANK_POINTS: RankPointsMap = {
  UNRANKED: 3.0,
  IRON: 1.0,
  BRONZE: 2.0,
  SILVER: 3.0,
  GOLD: 4.0,
  PLATINUM: 5.0,
  EMERALD: 6.0,
  DIAMOND_4_3: 7.0,
  DIAMOND_2_1: 8.0,
  MASTER_0_99: 9.0,
  MASTER_100_299: 10.5,
  MASTER_300_499: 12.0,
  GRANDMASTER: 30.0,
  CHALLENGER: 10.5,
};

export function getPlayerPoints(
  player: Pick<
    Player,
    | "rank"
    | "peak_rank"
    | "flex_rank"
    | "flex_peak_rank"
    | "peak_is_all_time"
    | "custom_points"
  >,
  rankPoints: RankPointsMap,
  currentWeight = 60,
  flexWeight = 100
): number {
  if (
    player.custom_points !== null &&
    player.custom_points !== undefined &&
    Number.isFinite(player.custom_points)
  ) {
    return Math.max(0, player.custom_points);
  }

  const clampedCurrW = Number.isFinite(currentWeight)
    ? Math.min(100, Math.max(0, currentWeight))
    : 60;
  const w = clampedCurrW / 100;
  const pw = 1 - w;

  const clampedFlexW = Number.isFinite(flexWeight)
    ? Math.min(100, Math.max(0, flexWeight))
    : 100;
  const fw = clampedFlexW / 100;

  const ptsOf = (r: PlayerRank): number =>
    Math.max(0, rankPoints[r] ?? DEFAULT_RANK_POINTS[r] ?? 0);

  const hasSoloCurrent = player.rank !== "UNRANKED";
  const hasFlexCurrent = Boolean(
    player.flex_rank && player.flex_rank !== "UNRANKED"
  );
  const hasSoloPeak = Boolean(
    player.peak_rank && player.peak_rank !== "UNRANKED"
  );
  const hasFlexPeak = Boolean(
    player.flex_peak_rank && player.flex_peak_rank !== "UNRANKED"
  );

  // Completely unranked with no historical peak at all -> fallback to UNRANKED points
  if (!hasSoloCurrent && !hasFlexCurrent && !hasSoloPeak && !hasFlexPeak) {
    return Math.round(ptsOf("UNRANKED") * 100) / 100;
  }

  // Helper for inactive current-rank deduction per /pravidla:
  // - Played within peakYears: current = max(0, peak - 2)
  // - No ranked within peakYears (all-time peak): current = max(0, min(peak * 0.5, peak - 2))
  const inactiveCurrentPts = (peakPts: number): number => {
    if (player.peak_is_all_time) {
      return Math.max(0, Math.min(peakPts * 0.5, peakPts - 2));
    }
    return Math.max(0, peakPts - 2);
  };

  // Solo/Duo score
  let soloScore = 0;
  if (hasSoloCurrent) {
    const currPts = ptsOf(player.rank);
    const peakPts = hasSoloPeak
      ? Math.max(currPts, ptsOf(player.peak_rank!))
      : currPts;
    soloScore = currPts * w + peakPts * pw;
  } else if (hasSoloPeak) {
    const peakPts = ptsOf(player.peak_rank!);
    const currPts = inactiveCurrentPts(peakPts);
    soloScore = currPts * w + peakPts * pw;
  }

  // FlexQ score (weighted by flexWeight %)
  let flexScore = 0;
  if (hasFlexCurrent) {
    const fCurrPts = ptsOf(player.flex_rank!);
    const fPeakPts = hasFlexPeak
      ? Math.max(fCurrPts, ptsOf(player.flex_peak_rank!))
      : fCurrPts;
    flexScore = (fCurrPts * w + fPeakPts * pw) * fw;
  } else if (hasFlexPeak) {
    const fPeakPts = ptsOf(player.flex_peak_rank!);
    const fCurrPts = inactiveCurrentPts(fPeakPts);
    flexScore = (fCurrPts * w + fPeakPts * pw) * fw;
  }

  return Math.max(0, Math.round(Math.max(soloScore, flexScore) * 100) / 100);
}

export function formatPoints(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return normalized.toString().replace(".", ",");
}

export function getTeamEloStatus(
  team: Pick<Team, "players">,
  settings: Pick<
    TournamentSettings,
    "rank_points" | "elo_offrole_threshold" | "elo_max_threshold"
  > & { elo_current_weight?: number; elo_flex_weight?: number }
): {
  totalPoints: number;
  status: "OK" | "OFFROLE" | "OVER_CAP";
  offroleLimit: number;
  maxLimit: number;
} {
  const rankPoints = settings.rank_points ?? DEFAULT_RANK_POINTS;
  const offrole = settings.elo_offrole_threshold ?? 25;
  const max = settings.elo_max_threshold ?? 28;
  const currentWeight = settings.elo_current_weight ?? 60;
  const flexWeight = settings.elo_flex_weight ?? 100;
  const offroleLimit = Math.min(offrole, max);
  const maxLimit = Math.max(offrole, max);

  const totalPoints = team.players
    .filter((p) => p.role !== "SUB")
    .reduce(
      (sum, p) => sum + getPlayerPoints(p, rankPoints, currentWeight, flexWeight),
      0
    );

  const status: "OK" | "OFFROLE" | "OVER_CAP" =
    totalPoints > maxLimit
      ? "OVER_CAP"
      : totalPoints > offroleLimit
      ? "OFFROLE"
      : "OK";

  return { totalPoints, status, offroleLimit, maxLimit };
}

export const DEFAULT_PUBLIC_TEXTS: PublicTextsMap = {
  edition_badge: "Winterblessed Edition",
  status_lockin_badge: "Lock-in fáze • Soupisky skryté",
  status_pre_badge: "Registrace / Čeká se na start",
  status_live_badge: "Turnaj probíhá",
  stat_teams_label: "Týmů",
  stat_players_label: "Hráčů",
  refresh_button: "Obnovit",
  nav_home: "Turnaj",
  nav_informace: "Informace",
  nav_pravidla: "Pravidla",
  nav_team_checker: "Team Checker",
  streamers_live_badge: "Právě vysílají",
  streamers_offline_badge: "Streameři turnaje",
  streamers_hint: "Kliknutím přejdete přímo na vysílání",
  streamers_watch_cta: "Sledovat",
  tab_bracket: "Pavouk a výsledky",
  tab_teams: "Přihlášené týmy",
  teams_heading: "Přihlášené týmy",
  teams_description:
    "Kliknutím na libovolný tým zobrazíte kompletní soupisku, role, ranky a odkazy na profily hráčů.",
  teams_lockin_description: "Soupisky jsou během Lock-in fáze skryté.",
  teams_empty_title: "Zatím nejsou přihlášeny žádné týmy",
  teams_empty_description:
    "Jakmile budou týmy zapsány, objeví se přehledně na této stránce.",
  team_card_cta: "Soupiska",
  team_card_lockin_badge: "Soupiska skryta",
  team_empty_roster: "Soupiska zatím prázdná",
  team_elo_over_cap: "Moc vysoké elo",
  team_elo_offrole: "Offrole",
  bracket_live_label: "Právě probíhá",
  bracket_finished_label: "Dohráno",
  bracket_empty_title: "Pavouk se právě připravuje",
  bracket_empty_description:
    "Zápasy zatím nebyly zveřejněny. Sledujte tuto stránku pro aktuální rozpis.",
  bracket_group_matches_heading: "Zápasy skupinové fáze",
  bracket_upper_heading: "Horní pavouk (Upper Bracket)",
  bracket_lower_heading: "Dolní pavouk (Lower Bracket)",
  bracket_grand_final_heading: "Grand Finále",
  bracket_standings_heading: "Tabulka skupiny",
  bracket_schedule_heading: "Přehledný rozpis všech zápasů",
  champion_badge: "Vítěz turnaje",
  sponsors_eyebrow: "Podpora turnaje",
  sponsors_heading: "Partneři a sponzoři",
  footer_tagline: "GL & HF na Vyvolávačově žlebu",
};
