export type TournamentMode = "LOCK_IN" | "PRE_TOURNAMENT" | "LIVE";

export type BracketFormat =
  | "THREE_STEPS"
  | "VANOCNI_PLAYOFF"
  | "SINGLE_ELIMINATION"
  | "DOUBLE_ELIMINATION"
  | "ROUND_ROBIN"
  | "CUSTOM";

export type BracketGroup = "UPPER" | "LOWER" | "FINAL" | "GROUP";

export type StreamPlatform = "TWITCH" | "YOUTUBE" | "KICK" | "OTHER";

export type PlayerRole = "TOP" | "JUNGLE" | "MID" | "ADC" | "SUPPORT" | "SUB";

export type PlayerRank =
  | "UNRANKED"
  | "IRON"
  | "BRONZE"
  | "SILVER"
  | "GOLD"
  | "PLATINUM"
  | "EMERALD"
  | "DIAMOND_4_3"
  | "DIAMOND_2_1"
  | "MASTER_0_99"
  | "MASTER_100_299"
  | "MASTER_300_499"
  | "GRANDMASTER"
  | "CHALLENGER";

export type MatchStatus = "SCHEDULED" | "LIVE" | "FINISHED";

export type RankPointsMap = Record<PlayerRank, number>;

export interface PublicTextsMap {
  edition_badge: string;
  status_lockin_badge: string;
  status_pre_badge: string;
  status_live_badge: string;
  stat_teams_label: string;
  stat_players_label: string;
  refresh_button: string;
  nav_home: string;
  nav_informace: string;
  nav_pravidla: string;
  nav_team_checker: string;
  streamers_live_badge: string;
  streamers_offline_badge: string;
  streamers_hint: string;
  streamers_watch_cta: string;
  tab_bracket: string;
  tab_teams: string;
  teams_heading: string;
  teams_description: string;
  teams_lockin_description: string;
  teams_empty_title: string;
  teams_empty_description: string;
  team_card_cta: string;
  team_card_lockin_badge: string;
  team_empty_roster: string;
  team_elo_over_cap: string;
  team_elo_offrole: string;
  bracket_live_label: string;
  bracket_finished_label: string;
  bracket_empty_title: string;
  bracket_empty_description: string;
  bracket_group_matches_heading: string;
  bracket_upper_heading: string;
  bracket_lower_heading: string;
  bracket_grand_final_heading: string;
  bracket_standings_heading: string;
  bracket_schedule_heading: string;
  champion_badge: string;
  sponsors_eyebrow: string;
  sponsors_heading: string;
  footer_tagline: string;
}

export interface TournamentSettings {
  id: number;
  name: string;
  subtitle: string;
  mode: TournamentMode;
  bracket_format: BracketFormat;
  elo_offrole_threshold: number;
  elo_max_threshold: number;
  elo_current_weight: number;
  elo_peak_years: number;
  elo_flex_weight: number;
  show_public_elo_warnings: boolean;
  rank_points: RankPointsMap;
  custom_texts: PublicTextsMap;
  updated_at: string;
}

export interface Player {
  id: number;
  team_id: number;
  riot_id: string;
  role: PlayerRole;
  rank: PlayerRank;
  peak_rank?: PlayerRank | null;
  flex_rank?: PlayerRank | null;
  flex_peak_rank?: PlayerRank | null;
  peak_is_all_time?: boolean;
  is_captain?: boolean;
  profile_url: string;
  custom_points: number | null;
  created_at: string;
}

export interface Team {
  id: number;
  name: string;
  tag: string;
  color: string;
  logo_url: string;
  seed_order: number;
  created_at: string;
  players: Player[];
  player_count?: number;
}

export interface Match {
  id: number;
  round: number;
  position: number;
  round_name: string;
  bracket_group: BracketGroup;
  best_of: number;
  team1_id: number | null;
  team2_id: number | null;
  score1: number;
  score2: number;
  status: MatchStatus;
  winner_id: number | null;
  next_match_id: number | null;
  next_match_slot: number | null;
  loser_next_match_id: number | null;
  loser_next_match_slot: number | null;
  scheduled_time: string;
  created_at: string;
}

export interface Streamer {
  id: number;
  name: string;
  stream_url: string;
  platform: StreamPlatform;
  avatar_url: string;
  description: string;
  is_live: boolean;
  sort_order: number;
  created_at: string;
}

export interface Sponsor {
  id: number;
  name: string;
  website_url: string;
  icon_url: string;
  emoji: string;
  tier: string;
  sort_order: number;
  created_at: string;
}

export interface CustomPage {
  slug: "informace" | "pravidla";
  title: string;
  subtitle: string;
  content: string;
  updated_at: string;
}

export interface TournamentData {
  settings: TournamentSettings;
  teams: Team[];
  matches: Match[];
  sponsors: Sponsor[];
  streamers: Streamer[];
  pages?: CustomPage[];
}
