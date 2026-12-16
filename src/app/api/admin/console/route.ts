import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi, sanitizeProfileUrl } from "@/lib/api-helpers";
import {
  createPlayer,
  createSponsor,
  createStreamer,
  createTeam,
  deletePlayer,
  deleteSponsor,
  deleteStreamer,
  deleteTeam,
  ensureCloudHydrated,
  getAdminTournamentData,
  getMatches,
  getSettings,
  getSponsors,
  getStreamers,
  getTeamsWithPlayers,
  updateMatch,
  updatePlayer,
  updateSettings,
  updateTeam,
} from "@/lib/db";
import {
  formatPoints,
  getTeamEloStatus,
  PLAYER_RANKS,
  PLAYER_ROLES,
  TEAM_COLOR_PRESETS,
} from "@/lib/constants";
import { isCloudSyncConfigured } from "@/lib/cloud-sync";
import { lookupPlayerOnOpgg } from "@/lib/opgg-lookup";
import type { MatchStatus, Player, PlayerRank, PlayerRole, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_RANKS = new Set<string>(PLAYER_RANKS.map((r) => r.value));
const VALID_ROLES = new Set<string>(PLAYER_ROLES.map((r) => r.value));

const ROLE_ALIASES: Record<string, PlayerRole> = {
  TOP: "TOP",
  JGL: "JUNGLE",
  JG: "JUNGLE",
  JUNGLE: "JUNGLE",
  MID: "MID",
  ADC: "ADC",
  BOT: "ADC",
  SUP: "SUPPORT",
  SUPP: "SUPPORT",
  SUPPORT: "SUPPORT",
  SUB: "SUB",
  NAHRADNIK: "SUB",
};

const RANK_ALIASES: Record<string, PlayerRank> = {
  UNRANKED: "UNRANKED",
  UNR: "UNRANKED",
  IRON: "IRON",
  BRONZE: "BRONZE",
  SILVER: "SILVER",
  GOLD: "GOLD",
  PLATINUM: "PLATINUM",
  PLAT: "PLATINUM",
  EMERALD: "EMERALD",
  EME: "EMERALD",
  DIAMOND: "DIAMOND_4_3",
  DIA: "DIAMOND_4_3",
  DIA34: "DIAMOND_4_3",
  DIA43: "DIAMOND_4_3",
  DIAMOND34: "DIAMOND_4_3",
  DIAMOND43: "DIAMOND_4_3",
  DIAMOND_4_3: "DIAMOND_4_3",
  DIA12: "DIAMOND_2_1",
  DIA21: "DIAMOND_2_1",
  DIAMOND12: "DIAMOND_2_1",
  DIAMOND21: "DIAMOND_2_1",
  DIAMOND_2_1: "DIAMOND_2_1",
  MASTER: "MASTER_0_99",
  MASTER0: "MASTER_0_99",
  MASTER_0_99: "MASTER_0_99",
  M0: "MASTER_0_99",
  MASTER100: "MASTER_100_299",
  MASTER_100_299: "MASTER_100_299",
  M100: "MASTER_100_299",
  MASTER300: "MASTER_300_499",
  MASTER_300_499: "MASTER_300_499",
  M300: "MASTER_300_499",
  GRANDMASTER: "GRANDMASTER",
  GM: "GRANDMASTER",
  CHALLENGER: "CHALLENGER",
  CHALL: "CHALLENGER",
};

interface ConsoleLine {
  level: "info" | "success" | "error";
  text: string;
}

function normalizeRole(raw: string): PlayerRole | null {
  const key = raw.trim().toUpperCase().replace(/[^A-Z]/g, "");
  return ROLE_ALIASES[key] ?? (VALID_ROLES.has(key) ? (key as PlayerRole) : null);
}

function normalizeRank(raw: string): PlayerRank | null {
  const key = raw.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
  return RANK_ALIASES[key] ?? (VALID_RANKS.has(key) ? (key as PlayerRank) : null);
}

function tokenizeArgs(line: string): string[] {
  const tokens: string[] = [];
  const regex = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(line)) !== null) {
    tokens.push(m[1] ?? m[2] ?? m[3]);
  }
  return tokens;
}

function findTeam(teams: Team[], query: string): Team | undefined {
  const q = query.trim().toLowerCase();
  const num = Number(q);
  if (Number.isInteger(num) && num > 0) {
    const byId = teams.find((t) => t.id === num);
    if (byId) return byId;
  }
  return (
    teams.find((t) => t.tag.toLowerCase() === q) ||
    teams.find((t) => t.name.toLowerCase() === q) ||
    teams.find((t) => t.name.toLowerCase().includes(q))
  );
}

function findPlayer(
  teams: Team[],
  query: string
): { team: Team; player: Player } | undefined {
  const q = query.trim().toLowerCase();
  const num = Number(q);
  for (const team of teams) {
    for (const player of team.players) {
      if (Number.isInteger(num) && num > 0 && player.id === num) {
        return { team, player };
      }
      if (player.riot_id.toLowerCase() === q) {
        return { team, player };
      }
    }
  }
  for (const team of teams) {
    for (const player of team.players) {
      if (player.riot_id.toLowerCase().includes(q)) {
        return { team, player };
      }
    }
  }
  return undefined;
}

interface ParsedPlayerSpec {
  role: PlayerRole;
  riot_id: string;
  rank: PlayerRank;
  peak_rank: PlayerRank | null;
  flex_rank: PlayerRank | null;
  flex_peak_rank: PlayerRank | null;
  custom_points: number | null;
  profile_url: string;
  useOpgg: boolean;
}

/**
 * Parses a player spec line like:
 *   TOP: JoJisek #TOP | Diamond | peak:Master | flex:Emerald | fpeak:Master | pts:8.5 | --opgg
 * or:
 *   TOP JoJisek#TOP Diamond peak:Master
 */
function parsePlayerSpecLine(
  rawLine: string,
  defaultOpgg: boolean
): ParsedPlayerSpec | null {
  const line = rawLine.trim();
  if (!line) return null;

  let role: PlayerRole | null = null;
  let rest = line;

  // Format with colon: "TOP: JoJisek #TOP | Diamond | peak:Master"
  const colonIdx = line.indexOf(":");
  if (colonIdx > 0 && colonIdx <= 12) {
    const candidateRole = normalizeRole(line.slice(0, colonIdx));
    if (candidateRole) {
      role = candidateRole;
      rest = line.slice(colonIdx + 1).trim();
    }
  }

  // Split by pipe "|" if present (preferred for Riot IDs with spaces like "JoJisek #TOP")
  let segments: string[];
  if (rest.includes("|")) {
    segments = rest
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
  } else {
    segments = tokenizeArgs(rest);
  }

  if (!role && segments.length > 0) {
    const candidateRole = normalizeRole(segments[0]);
    if (candidateRole) {
      role = candidateRole;
      segments = segments.slice(1);
    }
  }

  if (!role || segments.length === 0) return null;

  const riot_id = segments[0].trim();
  if (!riot_id) return null;

  let rank: PlayerRank = "UNRANKED";
  let peak_rank: PlayerRank | null = null;
  let flex_rank: PlayerRank | null = null;
  let flex_peak_rank: PlayerRank | null = null;
  let custom_points: number | null = null;
  let profile_url = "";
  let useOpgg = defaultOpgg;
  let rankExplicitlySet = false;

  for (const seg of segments.slice(1)) {
    const lower = seg.toLowerCase();
    if (lower === "--opgg" || lower === "opgg") {
      useOpgg = true;
      continue;
    }
    if (lower.startsWith("http://") || lower.startsWith("https://")) {
      profile_url = sanitizeProfileUrl(seg);
      continue;
    }
    const kv = seg.match(/^([a-z_-]+)\s*[:=]\s*(.+)$/i);
    if (kv) {
      const k = kv[1].toLowerCase();
      const v = kv[2].trim();
      if (k === "rank" || k === "solo" || k === "akt") {
        const r = normalizeRank(v);
        if (r) {
          rank = r;
          rankExplicitlySet = true;
        }
      } else if (k === "peak" || k === "speak" || k === "s-peak") {
        peak_rank = v.toLowerCase() === "none" ? null : normalizeRank(v);
      } else if (k === "flex") {
        flex_rank = v.toLowerCase() === "none" ? null : normalizeRank(v);
      } else if (k === "fpeak" || k === "f-peak" || k === "flexpeak") {
        flex_peak_rank = v.toLowerCase() === "none" ? null : normalizeRank(v);
      } else if (k === "pts" || k === "body" || k === "points") {
        const n = Number(v.replace(",", "."));
        if (Number.isFinite(n) && n >= 0) custom_points = n;
      } else if (k === "url" || k === "profil" || k === "profile") {
        profile_url = sanitizeProfileUrl(v);
      }
      continue;
    }
    // Plain rank token
    if (!rankExplicitlySet) {
      const r = normalizeRank(seg);
      if (r) {
        rank = r;
        rankExplicitlySet = true;
      }
    }
  }

  return {
    role,
    riot_id,
    rank,
    peak_rank,
    flex_rank,
    flex_peak_rank,
    custom_points,
    profile_url,
    useOpgg,
  };
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    await ensureCloudHydrated();
    const body = await request.json();
    const rawCommand = typeof body?.command === "string" ? body.command : "";
    if (!rawCommand.trim()) {
      return NextResponse.json(
        { lines: [{ level: "error", text: "Zadejte příkaz (zkuste 'help')." }] },
        { status: 400 }
      );
    }

    const rawLines: string[] = rawCommand
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l: string) => l.trimEnd());

    const output: ConsoleLine[] = [];
    let i = 0;

    while (i < rawLines.length) {
      const line = rawLines[i].trim();
      i++;
      if (!line || line.startsWith("#") || line.startsWith("//")) continue;

      const tokens = tokenizeArgs(line);
      const cmd = tokens[0]?.toLowerCase();
      const sub = tokens[1]?.toLowerCase();

      // HELP
      if (cmd === "help" || cmd === "?") {
        output.push(
          { level: "info", text: "=== DOSTUPNÉ PŘÍKAZY ADMIN KONZOLE ===" },
          {
            level: "info",
            text: 'team add "<Název>" [TAG] [#barva] [--opgg]  (+ volitelně na dalších řádcích hráči ROLE: RiotID | Rank | peak:X | flex:X | fpeak:X | pts:X)',
          },
          { level: "info", text: "team list  |  team delete <název|tag|id>  |  team rename <tým> \"<nový název>\" [TAG]" },
          { level: "info", text: "player add <tým> <ROLE> \"<RiotID>\" [rank] [peak:X] [flex:X] [fpeak:X] [pts:X] [--opgg]" },
          { level: "info", text: "player set \"<RiotID>\" [role:X] [rank:X] [peak:X|none] [flex:X|none] [fpeak:X|none] [pts:X|auto] [--opgg]" },
          { level: "info", text: "player delete \"<RiotID>\"" },
          { level: "info", text: "opgg \"<RiotID>\"  |  opgg sync <tým|all>" },
          { level: "info", text: "elo show  |  elo set <offrole|max|ratio|flex|peakyears> <hodnota>  |  elo rank <RANK> <body>" },
          { level: "info", text: "mode <lockin|pre|live>  |  tournament name \"<název>\"  |  tournament subtitle \"<podtitulek>\"" },
          { level: "info", text: "match list  |  match score <id> <s1> <s2> [FINISHED|LIVE|SCHEDULED]  |  match assign <id> <tým1|-> <tým2|->" },
          { level: "info", text: "sponsor list  |  sponsor add \"<název>\" [url] [tier]  |  sponsor delete <název|id>" },
          { level: "info", text: "streamer list  |  streamer add \"<název>\" <url> [live|offline]  |  streamer delete <název|id>" },
          { level: "info", text: "status" }
        );
        continue;
      }

      // STATUS
      if (cmd === "status") {
        const s = getSettings();
        const teams = getTeamsWithPlayers();
        const playersCount = teams.reduce((acc, t) => acc + t.players.length, 0);
        output.push({
          level: "info",
          text: `Turnaj: "${s.name}" | Mód: ${s.mode} | Týmy: ${teams.length} | Hráči: ${playersCount} | CloudSync (Turso): ${
            isCloudSyncConfigured() ? "ON" : "OFF"
          }`,
        });
        output.push({
          level: "info",
          text: `Elo: Offrole > ${formatPoints(s.elo_offrole_threshold)} b. | Max: ${formatPoints(
            s.elo_max_threshold
          )} b. | Poměr: ${s.elo_current_weight}/${100 - s.elo_current_weight} % | Flex: ${
            s.elo_flex_weight
          } % | Peak: ${s.elo_peak_years === 0 ? "all-time" : `${s.elo_peak_years} r.`}`,
        });
        continue;
      }

      // TEAM COMMANDS
      if (cmd === "team") {
        if (sub === "list") {
          const settings = getSettings();
          const teams = getTeamsWithPlayers();
          if (teams.length === 0) {
            output.push({ level: "info", text: "Žádné týmy nejsou zapsány." });
          } else {
            for (const t of teams) {
              const elo = getTeamEloStatus(t, settings);
              output.push({
                level: "info",
                text: `#${t.id} [${t.tag}] ${t.name} — ${t.players.length} hráčů | ${formatPoints(
                  elo.totalPoints
                )} b. (${elo.status})`,
              });
            }
          }
          continue;
        }

        if (sub === "add") {
          const restTokens = tokens.slice(2);
          const useOpggDefault = restTokens.some(
            (t) => t.toLowerCase() === "--opgg"
          );
          const cleanTokens = restTokens.filter(
            (t) => t.toLowerCase() !== "--opgg"
          );

          const name = cleanTokens[0];
          if (!name) {
            output.push({
              level: "error",
              text: 'Chybí název týmu. Použití: team add "Název týmu" [TAG] [#barva] [--opgg]',
            });
            continue;
          }

          let tag = "";
          let color =
            TEAM_COLOR_PRESETS[
              getTeamsWithPlayers().length % TEAM_COLOR_PRESETS.length
            ];

          for (const tok of cleanTokens.slice(1)) {
            if (/^#[0-9a-f]{6}$/i.test(tok)) {
              color = tok;
            } else if (!tag) {
              tag = tok.replace(/^\[|\]$/g, "").toUpperCase().slice(0, 6);
            }
          }
          if (!tag) {
            tag = name
              .split(/\s+/)
              .map((w) => w[0])
              .join("")
              .toUpperCase()
              .slice(0, 4) || "TEAM";
          }

          const createdTeam = createTeam({ name, tag, color });
          output.push({
            level: "success",
            text: `Vytvořen tým #${createdTeam.id} [${createdTeam.tag}] ${createdTeam.name} (${color}).`,
          });

          // Consume any following player spec lines belonging to this team block!
          const settings = getSettings();
          const peakYears = settings.elo_peak_years ?? 2;
          let addedCount = 0;

          while (i < rawLines.length) {
            const nextLine = rawLines[i].trim();
            if (!nextLine) {
              i++;
              break;
            }
            const spec = parsePlayerSpecLine(nextLine, useOpggDefault);
            if (!spec) break;
            i++;

            let finalRank = spec.rank;
            let finalPeak = spec.peak_rank;
            let finalFlex = spec.flex_rank;
            let finalFlexPeak = spec.flex_peak_rank;
            let finalUrl = spec.profile_url;
            let opggNote = "";

            if (spec.useOpgg) {
              const res = await lookupPlayerOnOpgg(spec.riot_id, "eune", peakYears);
              if (res) {
                if (spec.rank === "UNRANKED") finalRank = res.rank;
                if (finalPeak === null) finalPeak = res.peak_rank;
                if (finalFlex === null) finalFlex = res.flex_rank;
                if (finalFlexPeak === null) finalFlexPeak = res.flex_peak_rank;
                if (!finalUrl) finalUrl = res.profile_url;
                opggNote = ` [OP.GG: ${res.details}]`;
              } else {
                opggNote = " [OP.GG nenalezeno]";
              }
            }

            createPlayer({
              team_id: createdTeam.id,
              riot_id: spec.riot_id,
              role: spec.role,
              rank: finalRank,
              peak_rank: finalPeak,
              flex_rank: finalFlex,
              flex_peak_rank: finalFlexPeak,
              custom_points: spec.custom_points,
              profile_url: finalUrl,
            });
            addedCount++;
            output.push({
              level: "success",
              text: `  + ${spec.role}: ${spec.riot_id} (Solo: ${finalRank}${
                finalPeak ? ` / Peak: ${finalPeak}` : ""
              }${finalFlex ? ` | Flex: ${finalFlex}` : ""}${
                spec.custom_points !== null ? ` | ručně: ${spec.custom_points} b.` : ""
              })${opggNote}`,
            });
          }

          if (addedCount > 0) {
            const refreshed = getTeamsWithPlayers().find(
              (t) => t.id === createdTeam.id
            );
            if (refreshed) {
              const elo = getTeamEloStatus(refreshed, settings);
              output.push({
                level: "info",
                text: `=> Tým [${createdTeam.tag}] celkem: ${formatPoints(
                  elo.totalPoints
                )} b. (${elo.status})`,
              });
            }
          }
          continue;
        }

        if (sub === "delete" || sub === "rm") {
          const query = tokens.slice(2).join(" ");
          const team = findTeam(getTeamsWithPlayers(), query);
          if (!team) {
            output.push({ level: "error", text: `Tým "${query}" nebyl nalezen.` });
            continue;
          }
          deleteTeam(team.id);
          output.push({
            level: "success",
            text: `Tým #${team.id} [${team.tag}] ${team.name} byl smazán.`,
          });
          continue;
        }

        if (sub === "rename") {
          const query = tokens[2] || "";
          const newName = tokens[3];
          const newTag = tokens[4]?.replace(/^\[|\]$/g, "");
          const team = findTeam(getTeamsWithPlayers(), query);
          if (!team || !newName) {
            output.push({
              level: "error",
              text: 'Použití: team rename <tým> "<nový název>" [TAG]',
            });
            continue;
          }
          const updated = updateTeam(team.id, {
            name: newName,
            tag: newTag || undefined,
          });
          output.push({
            level: "success",
            text: `Tým upraven na [${updated?.tag}] ${updated?.name}.`,
          });
          continue;
        }
      }

      // PLAYER COMMANDS
      if (cmd === "player") {
        if (sub === "add") {
          const teamQuery = tokens[2] || "";
          const team = findTeam(getTeamsWithPlayers(), teamQuery);
          if (!team) {
            output.push({
              level: "error",
              text: `Tým "${teamQuery}" nebyl nalezen. Použití: player add <tým> <ROLE> "<RiotID>" [rank] [--opgg]`,
            });
            continue;
          }
          // Reconstruct player spec from tokens[3..]
          const spec = parsePlayerSpecLine(
            tokens
              .slice(3)
              .map((t) => (/\s/.test(t) ? `"${t}"` : t))
              .join(" "),
            false
          );
          if (!spec) {
            output.push({
              level: "error",
              text: 'Neplatný formát hráče. Použití: player add <tým> TOP "Nick #EUNE" Diamond peak:Master [--opgg]',
            });
            continue;
          }
          const settings = getSettings();
          let finalRank = spec.rank;
          let finalPeak = spec.peak_rank;
          let finalFlex = spec.flex_rank;
          let finalFlexPeak = spec.flex_peak_rank;
          let finalUrl = spec.profile_url;

          if (spec.useOpgg) {
            const res = await lookupPlayerOnOpgg(
              spec.riot_id,
              "eune",
              settings.elo_peak_years ?? 2
            );
            if (res) {
              if (spec.rank === "UNRANKED") finalRank = res.rank;
              if (finalPeak === null) finalPeak = res.peak_rank;
              if (finalFlex === null) finalFlex = res.flex_rank;
              if (finalFlexPeak === null) finalFlexPeak = res.flex_peak_rank;
              if (!finalUrl) finalUrl = res.profile_url;
            }
          }

          const created = createPlayer({
            team_id: team.id,
            riot_id: spec.riot_id,
            role: spec.role,
            rank: finalRank,
            peak_rank: finalPeak,
            flex_rank: finalFlex,
            flex_peak_rank: finalFlexPeak,
            custom_points: spec.custom_points,
            profile_url: finalUrl,
          });
          output.push({
            level: "success",
            text: `Hráč ${created.riot_id} (${created.role}, Solo: ${created.rank}) přidán do [${team.tag}].`,
          });
          continue;
        }

        if (sub === "set") {
          const query = tokens[2] || "";
          const found = findPlayer(getTeamsWithPlayers(), query);
          if (!found) {
            output.push({
              level: "error",
              text: `Hráč "${query}" nebyl nalezen.`,
            });
            continue;
          }
          const patch: Parameters<typeof updatePlayer>[1] = {};
          let doOpgg = false;
          for (const tok of tokens.slice(3)) {
            if (tok.toLowerCase() === "--opgg") {
              doOpgg = true;
              continue;
            }
            const kv = tok.match(/^([a-z_-]+)\s*[:=]\s*(.+)$/i);
            if (!kv) continue;
            const k = kv[1].toLowerCase();
            const v = kv[2].trim();
            if (k === "role") {
              const r = normalizeRole(v);
              if (r) patch.role = r;
            } else if (k === "rank" || k === "solo" || k === "akt") {
              const r = normalizeRank(v);
              if (r) patch.rank = r;
            } else if (k === "peak" || k === "speak" || k === "s-peak") {
              patch.peak_rank = v.toLowerCase() === "none" ? null : normalizeRank(v);
            } else if (k === "flex") {
              patch.flex_rank = v.toLowerCase() === "none" ? null : normalizeRank(v);
            } else if (k === "fpeak" || k === "f-peak") {
              patch.flex_peak_rank =
                v.toLowerCase() === "none" ? null : normalizeRank(v);
            } else if (k === "pts" || k === "body" || k === "points") {
              if (v.toLowerCase() === "auto" || v.toLowerCase() === "none") {
                patch.custom_points = null;
              } else {
                const n = Number(v.replace(",", "."));
                if (Number.isFinite(n) && n >= 0) patch.custom_points = n;
              }
            } else if (k === "url" || k === "profil") {
              patch.profile_url = sanitizeProfileUrl(v);
            }
          }

          if (doOpgg) {
            const settings = getSettings();
            const res = await lookupPlayerOnOpgg(
              found.player.riot_id,
              "eune",
              settings.elo_peak_years ?? 2
            );
            if (res) {
              patch.rank = patch.rank ?? res.rank;
              patch.peak_rank =
                patch.peak_rank !== undefined ? patch.peak_rank : res.peak_rank;
              patch.flex_rank =
                patch.flex_rank !== undefined ? patch.flex_rank : res.flex_rank;
              patch.flex_peak_rank =
                patch.flex_peak_rank !== undefined
                  ? patch.flex_peak_rank
                  : res.flex_peak_rank;
              patch.profile_url = patch.profile_url ?? res.profile_url;
            }
          }

          const updated = updatePlayer(found.player.id, patch);
          output.push({
            level: "success",
            text: `Hráč ${updated?.riot_id} upraven (Solo: ${updated?.rank}${
              updated?.peak_rank ? ` / Peak: ${updated.peak_rank}` : ""
            }${updated?.flex_rank ? ` | Flex: ${updated.flex_rank}` : ""}).`,
          });
          continue;
        }

        if (sub === "delete" || sub === "rm") {
          const query = tokens.slice(2).join(" ");
          const found = findPlayer(getTeamsWithPlayers(), query);
          if (!found) {
            output.push({
              level: "error",
              text: `Hráč "${query}" nebyl nalezen.`,
            });
            continue;
          }
          deletePlayer(found.player.id);
          output.push({
            level: "success",
            text: `Hráč ${found.player.riot_id} byl odebrán z [${found.team.tag}].`,
          });
          continue;
        }
      }

      // OPGG COMMANDS
      if (cmd === "opgg") {
        const settings = getSettings();
        const peakYears = settings.elo_peak_years ?? 2;

        if (sub === "sync") {
          const target = tokens.slice(2).join(" ").trim();
          const allTeams = getTeamsWithPlayers();
          const targetTeams =
            target.toLowerCase() === "all"
              ? allTeams
              : (() => {
                  const found = findTeam(allTeams, target);
                  return found ? [found] : [];
                })();

          if (targetTeams.length === 0) {
            output.push({
              level: "error",
              text: `Tým "${target}" nebyl nalezen. Použití: opgg sync <tým|all>`,
            });
            continue;
          }

          for (const team of targetTeams) {
            for (const p of team.players) {
              const res = await lookupPlayerOnOpgg(p.riot_id, "eune", peakYears);
              if (res) {
                updatePlayer(p.id, {
                  rank: res.rank,
                  peak_rank: res.peak_rank,
                  flex_rank: res.flex_rank,
                  flex_peak_rank: res.flex_peak_rank,
                  profile_url: res.profile_url,
                });
                output.push({
                  level: "success",
                  text: `[${team.tag}] ${p.riot_id} -> ${res.details}`,
                });
              } else {
                output.push({
                  level: "error",
                  text: `[${team.tag}] ${p.riot_id} -> OP.GG nenalezeno`,
                });
              }
            }
          }
          continue;
        }

        const riotId = tokens.slice(1).join(" ").trim();
        const res = await lookupPlayerOnOpgg(riotId, "eune", peakYears);
        if (!res) {
          output.push({
            level: "error",
            text: `OP.GG profil pro "${riotId}" nebyl nalezen.`,
          });
        } else {
          output.push({
            level: "success",
            text: `${riotId} -> ${res.details} | ${res.profile_url}`,
          });
        }
        continue;
      }

      // ELO COMMANDS
      if (cmd === "elo") {
        if (sub === "show") {
          const s = getSettings();
          output.push({
            level: "info",
            text: `Offrole: > ${formatPoints(s.elo_offrole_threshold)} b. | Max: ${formatPoints(
              s.elo_max_threshold
            )} b. | Poměr: ${s.elo_current_weight}% Akt / ${100 - s.elo_current_weight}% Peak | Flex: ${
              s.elo_flex_weight
            }% | Peak období: ${s.elo_peak_years === 0 ? "all-time" : `${s.elo_peak_years} r.`}`,
          });
          output.push({
            level: "info",
            text: PLAYER_RANKS.map(
              (r) => `${r.label}: ${formatPoints(s.rank_points[r.value] ?? 0)}`
            ).join(" | "),
          });
          continue;
        }

        if (sub === "set") {
          const field = tokens[2]?.toLowerCase();
          const val = Number((tokens[3] ?? "").replace(",", "."));
          if (!Number.isFinite(val) || val < 0) {
            output.push({
              level: "error",
              text: "Použití: elo set <offrole|max|ratio|flex|peakyears> <číslo>",
            });
            continue;
          }
          if (field === "offrole") {
            updateSettings({ elo_offrole_threshold: val });
            output.push({ level: "success", text: `Offrole hranice nastavena na ${formatPoints(val)} b.` });
          } else if (field === "max") {
            updateSettings({ elo_max_threshold: val });
            output.push({ level: "success", text: `Maximální limit nastaven na ${formatPoints(val)} b.` });
          } else if (field === "ratio") {
            const clamped = Math.min(100, Math.max(0, Math.round(val)));
            updateSettings({ elo_current_weight: clamped });
            output.push({
              level: "success",
              text: `Poměr nastaven na ${clamped} % Aktuální / ${100 - clamped} % Peak.`,
            });
          } else if (field === "flex") {
            const clamped = Math.min(100, Math.max(0, Math.round(val)));
            updateSettings({ elo_flex_weight: clamped });
            output.push({ level: "success", text: `Hodnota FlexQ nastavena na ${clamped} %.` });
          } else if (field === "peakyears" || field === "peak") {
            const yrs = Math.max(0, Math.round(val));
            updateSettings({ elo_peak_years: yrs });
            output.push({
              level: "success",
              text: `Období peaku nastaveno na ${yrs === 0 ? "celá historie (all-time)" : `${yrs} let`}.`,
            });
          } else {
            output.push({
              level: "error",
              text: `Neznámý parametr "${field}". Použijte: offrole, max, ratio, flex, peakyears.`,
            });
          }
          continue;
        }

        if (sub === "rank") {
          const rank = normalizeRank(tokens[2] || "");
          const val = Number((tokens[3] ?? "").replace(",", "."));
          if (!rank || !Number.isFinite(val) || val < 0) {
            output.push({
              level: "error",
              text: "Použití: elo rank <DIAMOND|MASTER|...> <body>",
            });
            continue;
          }
          updateSettings({ rank_points: { [rank]: val } });
          output.push({
            level: "success",
            text: `Bodová hodnota ranku ${rank} nastavena na ${formatPoints(val)} b.`,
          });
          continue;
        }
      }

      // MODE & TOURNAMENT
      if (cmd === "mode") {
        if (sub === "live") {
          updateSettings({ mode: "LIVE" });
          output.push({ level: "success", text: "Turnaj přepnut do režimu LIVE." });
        } else if (sub === "pre" || sub === "pre_tournament") {
          updateSettings({ mode: "PRE_TOURNAMENT" });
          output.push({
            level: "success",
            text: "Turnaj přepnut do režimu PRE_TOURNAMENT.",
          });
        } else if (sub === "lockin" || sub === "lock_in" || sub === "lock-in") {
          updateSettings({ mode: "LOCK_IN" });
          output.push({
            level: "success",
            text: "Turnaj přepnut do režimu LOCK_IN (soupisky jsou skryté).",
          });
        } else {
          output.push({ level: "error", text: "Použití: mode <lockin|pre|live>" });
        }
        continue;
      }

      if (cmd === "tournament") {
        const val = tokens.slice(2).join(" ").trim();
        if (sub === "name" && val) {
          updateSettings({ name: val });
          output.push({ level: "success", text: `Název turnaje změněn na "${val}".` });
        } else if (sub === "subtitle") {
          updateSettings({ subtitle: val });
          output.push({ level: "success", text: `Podtitulek turnaje změněn na "${val}".` });
        } else {
          output.push({
            level: "error",
            text: 'Použití: tournament name "<název>" | tournament subtitle "<podtitulek>"',
          });
        }
        continue;
      }

      // MATCHES
      if (cmd === "match") {
        const teams = getTeamsWithPlayers();
        const teamMap = new Map(teams.map((t) => [t.id, t]));
        if (sub === "list") {
          const matches = getMatches();
          if (matches.length === 0) {
            output.push({ level: "info", text: "Žádné zápasy." });
          } else {
            for (const m of matches) {
              const t1 = m.team1_id ? teamMap.get(m.team1_id)?.tag ?? `#${m.team1_id}` : "TBD";
              const t2 = m.team2_id ? teamMap.get(m.team2_id)?.tag ?? `#${m.team2_id}` : "TBD";
              output.push({
                level: "info",
                text: `#${m.id} (${m.round_name || `R${m.round}`}) ${t1} ${m.score1}:${m.score2} ${t2} [${m.status}]`,
              });
            }
          }
          continue;
        }

        if (sub === "score") {
          const matchId = Number(tokens[2]);
          const s1 = Number(tokens[3]);
          const s2 = Number(tokens[4]);
          const stRaw = tokens[5]?.toUpperCase() as MatchStatus | undefined;
          if (
            !Number.isInteger(matchId) ||
            !Number.isFinite(s1) ||
            !Number.isFinite(s2)
          ) {
            output.push({
              level: "error",
              text: "Použití: match score <matchId> <score1> <score2> [FINISHED|LIVE|SCHEDULED]",
            });
            continue;
          }
          const updated = updateMatch(matchId, {
            score1: s1,
            score2: s2,
            status:
              stRaw === "FINISHED" || stRaw === "LIVE" || stRaw === "SCHEDULED"
                ? stRaw
                : undefined,
          });
          if (!updated) {
            output.push({ level: "error", text: `Zápas #${matchId} nenalezen.` });
          } else {
            output.push({
              level: "success",
              text: `Zápas #${matchId} aktualizován: ${updated.score1}:${updated.score2} [${updated.status}].`,
            });
          }
          continue;
        }

        if (sub === "assign") {
          const matchId = Number(tokens[2]);
          const q1 = tokens[3] || "-";
          const q2 = tokens[4] || "-";
          if (!Number.isInteger(matchId)) {
            output.push({
              level: "error",
              text: "Použití: match assign <matchId> <tým1|-> <tým2|->",
            });
            continue;
          }
          const t1 = q1 === "-" ? null : findTeam(teams, q1)?.id ?? null;
          const t2 = q2 === "-" ? null : findTeam(teams, q2)?.id ?? null;
          const updated = updateMatch(matchId, { team1_id: t1, team2_id: t2 });
          if (!updated) {
            output.push({ level: "error", text: `Zápas #${matchId} nenalezen.` });
          } else {
            output.push({
              level: "success",
              text: `Zápas #${matchId} aktualizován (team1=${t1 ?? "TBD"}, team2=${t2 ?? "TBD"}).`,
            });
          }
          continue;
        }
      }

      // SPONSORS
      if (cmd === "sponsor") {
        if (sub === "list") {
          const sponsors = getSponsors();
          output.push(
            ...(sponsors.length
              ? sponsors.map((s) => ({
                  level: "info" as const,
                  text: `#${s.id} ${s.name} (${s.tier}) ${s.website_url}`,
                }))
              : [{ level: "info" as const, text: "Žádní sponzoři." }])
          );
          continue;
        }
        if (sub === "add") {
          const name = tokens[2];
          if (!name) {
            output.push({ level: "error", text: 'Použití: sponsor add "<název>" [url] [tier]' });
            continue;
          }
          const created = createSponsor({
            name,
            website_url: tokens[3] ? sanitizeProfileUrl(tokens[3]) : "",
            tier: tokens[4] || "Partner",
            emoji: "🎁",
          });
          output.push({
            level: "success",
            text: `Sponzor #${created.id} "${created.name}" byl přidán.`,
          });
          continue;
        }
        if (sub === "delete" || sub === "rm") {
          const q = tokens.slice(2).join(" ").toLowerCase();
          const sp = getSponsors().find(
            (s) => String(s.id) === q || s.name.toLowerCase().includes(q)
          );
          if (!sp) {
            output.push({ level: "error", text: `Sponzor "${q}" nenalezen.` });
            continue;
          }
          deleteSponsor(sp.id);
          output.push({ level: "success", text: `Sponzor "${sp.name}" smazán.` });
          continue;
        }
      }

      // STREAMERS
      if (cmd === "streamer") {
        if (sub === "list") {
          const streamers = getStreamers();
          output.push(
            ...(streamers.length
              ? streamers.map((s) => ({
                  level: "info" as const,
                  text: `#${s.id} ${s.name} [${s.is_live ? "LIVE" : "offline"}] ${s.stream_url}`,
                }))
              : [{ level: "info" as const, text: "Žádní streameři." }])
          );
          continue;
        }
        if (sub === "add") {
          const name = tokens[2];
          const url = tokens[3];
          if (!name || !url) {
            output.push({
              level: "error",
              text: 'Použití: streamer add "<název>" <url> [live|offline]',
            });
            continue;
          }
          const isLive = tokens[4]?.toLowerCase() === "live";
          const created = createStreamer({
            name,
            stream_url: sanitizeProfileUrl(url),
            is_live: isLive,
          });
          output.push({
            level: "success",
            text: `Streamer #${created.id} "${created.name}" přidán.`,
          });
          continue;
        }
        if (sub === "delete" || sub === "rm") {
          const q = tokens.slice(2).join(" ").toLowerCase();
          const st = getStreamers().find(
            (s) => String(s.id) === q || s.name.toLowerCase().includes(q)
          );
          if (!st) {
            output.push({ level: "error", text: `Streamer "${q}" nenalezen.` });
            continue;
          }
          deleteStreamer(st.id);
          output.push({ level: "success", text: `Streamer "${st.name}" smazán.` });
          continue;
        }
      }

      output.push({
        level: "error",
        text: `Neznámý příkaz: "${line}". Napište 'help' pro seznam příkazů.`,
      });
    }

    return NextResponse.json({
      lines: output,
      data: getAdminTournamentData(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        lines: [
          {
            level: "error",
            text: `Chyba při provádění příkazu: ${
              err instanceof Error ? err.message : "neznámá chyba"
            }`,
          },
        ],
      },
      { status: 500 }
    );
  }
}
