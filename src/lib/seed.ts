import { DatabaseSync } from "node:sqlite";
import type { PlayerRank, PlayerRole } from "./types";

interface SeedPlayer {
  riot_id: string;
  role: PlayerRole;
  rank: PlayerRank;
  profile_url: string;
}

interface SeedTeam {
  name: string;
  tag: string;
  color: string;
  players: SeedPlayer[];
}

const DEMO_TEAMS: SeedTeam[] = [
  {
    name: "Winterblessed Kings",
    tag: "WBK",
    color: "#38BDF8",
    players: [
      { riot_id: "FrostBlade#EUNE", role: "TOP", rank: "DIAMOND", profile_url: "https://www.op.gg/summoners/eune/FrostBlade-EUNE" },
      { riot_id: "IceViego#EUNE", role: "JUNGLE", rank: "MASTER", profile_url: "https://www.op.gg/summoners/eune/IceViego-EUNE" },
      { riot_id: "AuroraMid#EUNE", role: "MID", rank: "EMERALD", profile_url: "https://u.gg/lol/profile/eun1/auroramid-eune/overview" },
      { riot_id: "SnowJinx#EUNE", role: "ADC", rank: "DIAMOND", profile_url: "https://www.op.gg/summoners/eune/SnowJinx-EUNE" },
      { riot_id: "BraumShield#EUNE", role: "SUPPORT", rank: "PLATINUM", profile_url: "" },
    ],
  },
  {
    name: "Hextech Santas",
    tag: "HXS",
    color: "#C89B3C",
    players: [
      { riot_id: "OrnnForge#EUNE", role: "TOP", rank: "EMERALD", profile_url: "https://www.op.gg/summoners/eune/OrnnForge-EUNE" },
      { riot_id: "GragasCask#EUNE", role: "JUNGLE", rank: "DIAMOND", profile_url: "https://dpm.lol/GragasCask-EUNE" },
      { riot_id: "ViktorHex#EUNE", role: "MID", rank: "GRANDMASTER", profile_url: "https://www.op.gg/summoners/eune/ViktorHex-EUNE" },
      { riot_id: "CaitlynHex#EUNE", role: "ADC", rank: "PLATINUM", profile_url: "https://www.op.gg/summoners/eune/CaitlynHex-EUNE" },
      { riot_id: "ThreshLamp#EUNE", role: "SUPPORT", rank: "EMERALD", profile_url: "https://www.op.gg/summoners/eune/ThreshLamp-EUNE" },
      { riot_id: "PoroSub#EUNE", role: "SUB", rank: "GOLD", profile_url: "" },
    ],
  },
  {
    name: "Freljord Wolves",
    tag: "FLW",
    color: "#6366F1",
    players: [
      { riot_id: "VolibearCZ#EUNE", role: "TOP", rank: "PLATINUM", profile_url: "https://www.op.gg/summoners/eune/VolibearCZ-EUNE" },
      { riot_id: "SejuaniBoar#EUNE", role: "JUNGLE", rank: "EMERALD", profile_url: "https://www.op.gg/summoners/eune/SejuaniBoar-EUNE" },
      { riot_id: "LissandraIce#EUNE", role: "MID", rank: "DIAMOND", profile_url: "https://www.op.gg/summoners/eune/LissandraIce-EUNE" },
      { riot_id: "AsheArrow#EUNE", role: "ADC", rank: "GOLD", profile_url: "https://u.gg/lol/profile/eun1/ashearrow-eune/overview" },
      { riot_id: "NamiWave#EUNE", role: "SUPPORT", rank: "PLATINUM", profile_url: "" },
    ],
  },
  {
    name: "Kapříci ze Žlebu",
    tag: "KAPR",
    color: "#10B981",
    players: [
      { riot_id: "KarpTop#EUNE", role: "TOP", rank: "GOLD", profile_url: "https://www.op.gg/summoners/eune/KarpTop-EUNE" },
      { riot_id: "SmiteSteal#EUNE", role: "JUNGLE", rank: "PLATINUM", profile_url: "https://www.op.gg/summoners/eune/SmiteSteal-EUNE" },
      { riot_id: "Yasuo010#EUNE", role: "MID", rank: "SILVER", profile_url: "" },
      { riot_id: "EzrealQ#EUNE", role: "ADC", rank: "EMERALD", profile_url: "https://www.op.gg/summoners/eune/EzrealQ-EUNE" },
      { riot_id: "YuumiAFK#EUNE", role: "SUPPORT", rank: "GOLD", profile_url: "" },
    ],
  },
  {
    name: "Baronova Nadílka",
    tag: "BRN",
    color: "#A855F7",
    players: [
      { riot_id: "DariusDunk#EUNE", role: "TOP", rank: "DIAMOND", profile_url: "https://www.op.gg/summoners/eune/DariusDunk-EUNE" },
      { riot_id: "LeeSinKick#EUNE", role: "JUNGLE", rank: "CHALLENGER", profile_url: "https://www.op.gg/summoners/eune/LeeSinKick-EUNE" },
      { riot_id: "AhriCharm#EUNE", role: "MID", rank: "MASTER", profile_url: "https://www.op.gg/summoners/eune/AhriCharm-EUNE" },
      { riot_id: "KaisaVoid#EUNE", role: "ADC", rank: "DIAMOND", profile_url: "https://www.op.gg/summoners/eune/KaisaVoid-EUNE" },
      { riot_id: "RakanDance#EUNE", role: "SUPPORT", rank: "EMERALD", profile_url: "https://www.op.gg/summoners/eune/RakanDance-EUNE" },
    ],
  },
  {
    name: "Svařák Gaming",
    tag: "SVK",
    color: "#EF4444",
    players: [
      { riot_id: "GarenSpin#EUNE", role: "TOP", rank: "SILVER", profile_url: "" },
      { riot_id: "AmumuCry#EUNE", role: "JUNGLE", rank: "GOLD", profile_url: "https://www.op.gg/summoners/eune/AmumuCry-EUNE" },
      { riot_id: "LuxLaser#EUNE", role: "MID", rank: "PLATINUM", profile_url: "https://www.op.gg/summoners/eune/LuxLaser-EUNE" },
      { riot_id: "MFult#EUNE", role: "ADC", rank: "GOLD", profile_url: "" },
      { riot_id: "LeonaSun#EUNE", role: "SUPPORT", rank: "BRONZE", profile_url: "" },
    ],
  },
  {
    name: "Poro Express",
    tag: "PORO",
    color: "#F59E0B",
    players: [
      { riot_id: "AatroxCZ#EUNE", role: "TOP", rank: "EMERALD", profile_url: "https://www.op.gg/summoners/eune/AatroxCZ-EUNE" },
      { riot_id: "KindredMark#EUNE", role: "JUNGLE", rank: "DIAMOND", profile_url: "https://dpm.lol/KindredMark-EUNE" },
      { riot_id: "SyndraOrbs#EUNE", role: "MID", rank: "PLATINUM", profile_url: "https://www.op.gg/summoners/eune/SyndraOrbs-EUNE" },
      { riot_id: "LucianDash#EUNE", role: "ADC", rank: "EMERALD", profile_url: "https://www.op.gg/summoners/eune/LucianDash-EUNE" },
      { riot_id: "MilioHeal#EUNE", role: "SUPPORT", rank: "GOLD", profile_url: "" },
    ],
  },
  {
    name: "Sněhová Bouře",
    tag: "SNB",
    color: "#EC4899",
    players: [
      { riot_id: "CamilleQ#EUNE", role: "TOP", rank: "PLATINUM", profile_url: "https://www.op.gg/summoners/eune/CamilleQ-EUNE" },
      { riot_id: "NunuSnowball#EUNE", role: "JUNGLE", rank: "EMERALD", profile_url: "https://www.op.gg/summoners/eune/NunuSnowball-EUNE" },
      { riot_id: "AniviaWall#EUNE", role: "MID", rank: "DIAMOND", profile_url: "https://www.op.gg/summoners/eune/AniviaWall-EUNE" },
      { riot_id: "XayahFeather#EUNE", role: "ADC", rank: "PLATINUM", profile_url: "" },
      { riot_id: "BardChime#EUNE", role: "SUPPORT", rank: "UNRANKED", profile_url: "" },
    ],
  },
];

export function seedInitialData(db: DatabaseSync, reset = false) {
  const now = new Date().toISOString();

  db.exec("BEGIN");
  try {
    if (reset) {
      db.exec("DELETE FROM matches; DELETE FROM players; DELETE FROM teams; DELETE FROM sponsors;");
    }

    db.prepare(
      `INSERT OR REPLACE INTO tournament_settings (id, name, subtitle, mode, updated_at)
       VALUES (1, ?, ?, ?, ?)`
    ).run(
      "Vánoční LoL Turnaj 2026",
      "Winterblessed Rift • 20. prosince 2026 • 5v5 Tournament Draft",
      "PRE_TOURNAMENT",
      now
    );

    const insertTeam = db.prepare(
      `INSERT INTO teams (name, tag, color, logo_url, seed_order, created_at)
       VALUES (?, ?, ?, '', ?, ?)`
    );
    const insertPlayer = db.prepare(
      `INSERT INTO players (team_id, riot_id, role, rank, profile_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    const teamIds: number[] = [];
    DEMO_TEAMS.forEach((team, index) => {
      const res = insertTeam.run(team.name, team.tag, team.color, index + 1, now);
      const teamId = Number(res.lastInsertRowid);
      teamIds.push(teamId);
      for (const p of team.players) {
        insertPlayer.run(teamId, p.riot_id, p.role, p.rank, p.profile_url, now);
      }
    });

    const insertMatch = db.prepare(
      `INSERT INTO matches (
        round, position, round_name, best_of,
        team1_id, team2_id, score1, score2,
        status, winner_id, next_match_id, next_match_slot,
        scheduled_time, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Round 3: Finále (BO3)
    const finalId = Number(
      insertMatch.run(3, 0, "Finále", 3, null, null, 0, 0, "SCHEDULED", null, null, null, "21:00", now)
        .lastInsertRowid
    );

    // Round 2: Semifinále (BO3)
    const sf1Id = Number(
      insertMatch.run(2, 0, "Semifinále", 3, teamIds[0], null, 0, 0, "SCHEDULED", null, finalId, 1, "19:30", now)
        .lastInsertRowid
    );
    const sf2Id = Number(
      insertMatch.run(2, 1, "Semifinále", 3, teamIds[4], null, 0, 0, "SCHEDULED", null, finalId, 2, "19:30", now)
        .lastInsertRowid
    );

    // Round 1: Čtvrtfinále (BO1)
    insertMatch.run(1, 0, "Čtvrtfinále", 1, teamIds[0], teamIds[7], 1, 0, "FINISHED", teamIds[0], sf1Id, 1, "18:00", now);
    insertMatch.run(1, 1, "Čtvrtfinále", 1, teamIds[3], teamIds[2], 0, 0, "LIVE", null, sf1Id, 2, "18:00", now);
    insertMatch.run(1, 2, "Čtvrtfinále", 1, teamIds[4], teamIds[5], 1, 0, "FINISHED", teamIds[4], sf2Id, 1, "18:30", now);
    insertMatch.run(1, 3, "Čtvrtfinále", 1, teamIds[1], teamIds[6], 0, 0, "SCHEDULED", null, sf2Id, 2, "18:30", now);

    // Seed 3 demo sponsors
    const insertSponsor = db.prepare(
      `INSERT INTO sponsors (name, website_url, icon_url, emoji, tier, sort_order, created_at)
       VALUES (?, ?, '', ?, ?, ?, ?)`
    );
    insertSponsor.run("Hextech Gear", "https://www.leagueoflegends.com", "⚡", "Hlavní partner", 1, now);
    insertSponsor.run("Winterblessed RP", "https://www.op.gg", "🎁", "Ceny pro vítěze", 2, now);
    insertSponsor.run("Poro Café", "", "☕", "Komunitní partner", 3, now);

    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
