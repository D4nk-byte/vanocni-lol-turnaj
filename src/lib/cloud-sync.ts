import type { TournamentData } from "./types";

/**
 * Free persistent cloud storage adapter using Turso (libSQL) HTTP Pipeline API.
 * When TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are configured in environment variables,
 * the tournament state is automatically restored on cold start and synced after every admin write.
 * When not configured, the app runs seamlessly on local SQLite.
 */

function getTursoConfig(): { httpUrl: string; token: string } | null {
  const rawUrl = process.env.TURSO_DATABASE_URL?.trim();
  const token = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!rawUrl || !token) return null;

  const httpUrl = rawUrl
    .replace(/^libsql:\/\//i, "https://")
    .replace(/\/+$/, "");

  return { httpUrl: `${httpUrl}/v2/pipeline`, token };
}

export function isCloudSyncConfigured(): boolean {
  return getTursoConfig() !== null;
}

interface TursoResponse {
  results?: Array<{
    type: string;
    response?: {
      type: string;
      result?: {
        rows?: Array<Array<{ type: string; value?: string | null }>>;
      };
    };
  }>;
}

async function runTursoPipeline(
  requests: Array<{
    type: "execute" | "close";
    stmt?: {
      sql: string;
      args?: Array<{ type: "text" | "integer"; value: string }>;
    };
  }>
): Promise<TursoResponse | null> {
  const cfg = getTursoConfig();
  if (!cfg) return null;

  const res = await fetch(cfg.httpUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ requests }),
    cache: "no-store",
  });

  if (!res.ok) {
    console.error(`[CloudSync] Turso HTTP error ${res.status}`);
    return null;
  }

  return (await res.json()) as TursoResponse;
}

export async function fetchCloudSnapshotTimestamp(): Promise<string | null> {
  try {
    const data = await runTursoPipeline([
      {
        type: "execute",
        stmt: {
          sql: "SELECT updated_at FROM tournament_snapshots WHERE id = 1",
        },
      },
      { type: "close" },
    ]);
    return data?.results?.[0]?.response?.result?.rows?.[0]?.[0]?.value ?? null;
  } catch {
    return null;
  }
}

export async function fetchCloudSnapshotWithMeta(): Promise<{
  snapshot: TournamentData;
  updatedAt: string | null;
} | null> {
  try {
    const data = await runTursoPipeline([
      {
        type: "execute",
        stmt: {
          sql: `CREATE TABLE IF NOT EXISTS tournament_snapshots (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            payload TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )`,
        },
      },
      {
        type: "execute",
        stmt: {
          sql: "SELECT payload, updated_at FROM tournament_snapshots WHERE id = 1",
        },
      },
      { type: "close" },
    ]);

    const row = data?.results?.[1]?.response?.result?.rows?.[0];
    const payloadCell = row?.[0]?.value;
    const updatedAt = row?.[1]?.value ?? null;
    if (!payloadCell) return null;

    return {
      snapshot: JSON.parse(payloadCell) as TournamentData,
      updatedAt,
    };
  } catch (err) {
    console.error("[CloudSync] Failed to fetch snapshot:", err);
    return null;
  }
}

export async function fetchCloudSnapshot(): Promise<TournamentData | null> {
  const res = await fetchCloudSnapshotWithMeta();
  return res?.snapshot ?? null;
}

export async function pushCloudSnapshot(
  snapshot: TournamentData
): Promise<string | null> {
  const cfg = getTursoConfig();
  if (!cfg) return null;

  try {
    const now = new Date().toISOString();
    const payload = JSON.stringify(snapshot);
    const res = await runTursoPipeline([
      {
        type: "execute",
        stmt: {
          sql: `CREATE TABLE IF NOT EXISTS tournament_snapshots (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            payload TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )`,
        },
      },
      {
        type: "execute",
        stmt: {
          sql: `INSERT OR REPLACE INTO tournament_snapshots (id, payload, updated_at)
                VALUES (1, ?, ?)`,
          args: [
            { type: "text", value: payload },
            { type: "text", value: now },
          ],
        },
      },
      { type: "close" },
    ]);
    return res !== null ? now : null;
  } catch (err) {
    console.error("[CloudSync] Failed to push snapshot:", err);
    return null;
  }
}
