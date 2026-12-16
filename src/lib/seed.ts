import { DatabaseSync } from "node:sqlite";
import type { PlayerRank, PlayerRole } from "./types";

interface SeedPlayer {
  riot_id: string;
  role: PlayerRole;
  rank: PlayerRank;
  profile_url: string;
  custom_points?: number | null;
}

interface SeedTeam {
  name: string;
  tag: string;
  color: string;
  players: SeedPlayer[];
}

const INITIAL_TEAMS: SeedTeam[] = [
  {
    name: "TestTeam",
    tag: "TT",
    color: "#38BDF8",
    players: [
      {
        riot_id: "JoJisek #TOP",
        role: "TOP",
        rank: "DIAMOND_4_3",
        profile_url: "https://op.gg/lol/summoners/eune/JoJisek-Top",
        custom_points: 7,
      },
      {
        riot_id: "Flenma #EUNE",
        role: "JUNGLE",
        rank: "GOLD",
        profile_url: "https://op.gg/lol/summoners/eune/Flenma-EUNE",
      },
      {
        riot_id: "WertPlayer123 #EUNE",
        role: "MID",
        rank: "DIAMOND_2_1",
        profile_url: "https://op.gg/lol/summoners/eune/WertPlayer123-EUNE",
      },
      {
        riot_id: "Magič #45678",
        role: "ADC",
        rank: "IRON",
        profile_url: "https://op.gg/lol/summoners/eune/Magi%C4%8D-45678",
      },
      {
        riot_id: "vokrie3 #EUNE",
        role: "SUPPORT",
        rank: "DIAMOND_4_3",
        profile_url: "https://op.gg/lol/summoners/eune/vokrie3-EUNE",
      },
      {
        riot_id: "BuddDwyer #LECO",
        role: "SUB",
        rank: "CHALLENGER",
        profile_url: "https://op.gg/lol/summoners/eune/BuddDwyer-LECO",
      },
    ],
  },
];

const INITIAL_RANK_POINTS = {
  UNRANKED: 3,
  IRON: 0,
  BRONZE: 1,
  SILVER: 2,
  GOLD: 3,
  PLATINUM: 4,
  EMERALD: 5.5,
  DIAMOND_4_3: 7.0,
  DIAMOND_2_1: 8.0,
  MASTER_0_99: 9,
  MASTER_100_299: 10.5,
  MASTER_300_499: 12,
  GRANDMASTER: 30,
  CHALLENGER: 999,
};

export function seedInitialData(db: DatabaseSync, reset = false) {
  const now = new Date().toISOString();

  db.exec("BEGIN");
  try {
    if (reset) {
      db.exec(
        "DELETE FROM matches; DELETE FROM players; DELETE FROM teams; DELETE FROM sponsors; DELETE FROM streamers;"
      );
    }

    db.prepare(
      `INSERT OR REPLACE INTO tournament_settings (
        id, name, subtitle, mode, bracket_format,
        elo_offrole_threshold, elo_max_threshold,
        rank_points_json, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "Vánoční LoL Turnaj 2026",
      "Winterblessed Rift • 20. prosince 2026 • 5v5 Tournament Draft",
      "PRE_TOURNAMENT",
      "VANOCNI_PLAYOFF",
      25,
      28,
      JSON.stringify(INITIAL_RANK_POINTS),
      now
    );

    const insertTeam = db.prepare(
      `INSERT INTO teams (name, tag, color, logo_url, seed_order, created_at)
       VALUES (?, ?, ?, '', ?, ?)`
    );
    const insertPlayer = db.prepare(
      `INSERT INTO players (team_id, riot_id, role, rank, profile_url, custom_points, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    INITIAL_TEAMS.forEach((team, index) => {
      const res = insertTeam.run(team.name, team.tag, team.color, index + 1, now);
      const teamId = Number(res.lastInsertRowid);
      for (const p of team.players) {
        insertPlayer.run(
          teamId,
          p.riot_id,
          p.role,
          p.rank,
          p.profile_url,
          p.custom_points ?? null,
          now
        );
      }
    });

    // Vánoční Play-off bracket (P1–P4, Finále, O 3./5./7. místo)
    const insertMatch = db.prepare(
      `INSERT INTO matches (
        round, position, round_name, bracket_group, best_of,
        team1_id, team2_id, score1, score2,
        status, winner_id, next_match_id, next_match_slot,
        loser_next_match_id, loser_next_match_slot,
        scheduled_time, created_at
      ) VALUES (?, ?, ?, 'UPPER', ?, NULL, NULL, 0, 0, 'SCHEDULED', NULL, ?, ?, ?, ?, ?, ?)`
    );

    const finalId = Number(
      insertMatch.run(3, 0, "Finále", 3, null, null, null, null, "18:00–20:00", now)
        .lastInsertRowid
    );
    const thirdId = Number(
      insertMatch.run(3, 1, "O 3. místo", 1, null, null, null, null, "18:00", now)
        .lastInsertRowid
    );
    const p3Id = Number(
      insertMatch.run(2, 0, "P3", 1, finalId, 1, thirdId, 1, "17:00", now)
        .lastInsertRowid
    );
    const p4Id = Number(
      insertMatch.run(2, 1, "P4", 1, finalId, 2, thirdId, 2, "17:00", now)
        .lastInsertRowid
    );
    const fifthId = Number(
      insertMatch.run(2, 2, "O 5. místo", 1, null, null, null, null, "17:00", now)
        .lastInsertRowid
    );
    insertMatch.run(1, 0, "P1", 1, p3Id, 2, fifthId, 1, "16:00", now);
    insertMatch.run(1, 1, "P2", 1, p4Id, 2, fifthId, 2, "16:00", now);
    insertMatch.run(1, 2, "O 7. místo", 1, null, null, null, null, "16:00", now);

    // Sponsor
    db.prepare(
      `INSERT INTO sponsors (name, website_url, icon_url, emoji, tier, sort_order, created_at)
       VALUES (?, ?, '', ?, ?, ?, ?)`
    ).run("Cukrářství Madel", "https://cukrarstvimadel.cz/", "🎁", "Sponzor", 1, now);

    // Streamer
    db.prepare(
      `INSERT INTO streamers (name, stream_url, platform, avatar_url, description, is_live, sort_order, created_at)
       VALUES (?, ?, 'TWITCH', '', '', 1, 1, ?)`
    ).run("carzzy", "https://www.twitch.tv/carzzy", now);

    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
