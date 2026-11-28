"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Edit2,
  RotateCcw,
  X,
} from "lucide-react";
import type { Player, PlayerRank, RankPointsMap, Team } from "@/lib/types";
import {
  formatPoints,
  getPlayerPoints,
  PLAYER_RANKS,
  RANK_MAP,
} from "@/lib/constants";
import { RoleIcon } from "../RoleIcon";
import { TeamAvatar } from "../TeamAvatar";

export interface PlayerRanksPatch {
  rank: PlayerRank;
  peak_rank: PlayerRank | null;
  flex_rank: PlayerRank | null;
  flex_peak_rank: PlayerRank | null;
}

interface TeamEloChartProps {
  team: Team;
  rankPoints: RankPointsMap;
  offroleThreshold: number;
  maxThreshold: number;
  currentWeight?: number;
  flexWeight?: number;
  onUpdatePlayerPoints?: (
    playerId: number,
    customPoints: number | null
  ) => Promise<void>;
  onUpdatePlayerRanks?: (
    playerId: number,
    ranks: PlayerRanksPatch
  ) => Promise<void>;
  showHeader?: boolean;
}

export function TeamEloChart({
  team,
  rankPoints,
  offroleThreshold,
  maxThreshold,
  currentWeight = 60,
  flexWeight = 100,
  onUpdatePlayerPoints,
  onUpdatePlayerRanks,
  showHeader = true,
}: TeamEloChartProps) {
  const [editingPlayerId, setEditingPlayerId] = useState<number | null>(null);
  const [draftValue, setDraftValue] = useState<string>("");
  const [savingId, setSavingId] = useState<number | null>(null);

  const activePlayers = team.players.filter((p) => p.role !== "SUB");
  const subPlayers = team.players.filter((p) => p.role === "SUB");

  const totalPoints = activePlayers.reduce(
    (sum, p) => sum + getPlayerPoints(p, rankPoints, currentWeight, flexWeight),
    0
  );

  // Determine status against the 2 thresholds
  const safeOffrole = Math.min(offroleThreshold, maxThreshold);
  const safeMax = Math.max(offroleThreshold, maxThreshold);

  const status: "OK" | "OFFROLE" | "OVER_CAP" =
    totalPoints > safeMax
      ? "OVER_CAP"
      : totalPoints > safeOffrole
      ? "OFFROLE"
      : "OK";

  // Fixed 0–12 b. scale for individual player bars (so extreme values like 999 on a SUB don't squash bars)
  const maxPlayerScale = 12;

  const gaugeMax = Math.max(
    Math.ceil((safeMax * 1.28) / 2) * 2,
    Math.ceil((totalPoints * 1.12) / 2) * 2,
    10
  );

  const offrolePct = Math.min(100, (safeOffrole / gaugeMax) * 100);
  const maxPct = Math.min(100, (safeMax / gaugeMax) * 100);
  const totalPct = Math.min(100, (totalPoints / gaugeMax) * 100);

  function startEdit(player: Player) {
    setEditingPlayerId(player.id);
    setDraftValue(
      String(getPlayerPoints(player, rankPoints, currentWeight, flexWeight))
    );
  }

  async function saveEdit(playerId: number) {
    if (!onUpdatePlayerPoints) return;
    const normalized = draftValue.replace(",", ".").trim();
    const num = Number(normalized);
    if (!Number.isFinite(num) || num < 0) return;
    setSavingId(playerId);
    try {
      await onUpdatePlayerPoints(playerId, Math.round(num * 100) / 100);
      setEditingPlayerId(null);
    } finally {
      setSavingId(null);
    }
  }

  async function resetToRankDefault(playerId: number) {
    if (!onUpdatePlayerPoints) return;
    setSavingId(playerId);
    try {
      await onUpdatePlayerPoints(playerId, null);
      setEditingPlayerId(null);
    } finally {
      setSavingId(null);
    }
  }

  const barColorClass =
    status === "OVER_CAP"
      ? "bg-rose-500"
      : status === "OFFROLE"
      ? "bg-amber-400"
      : "bg-emerald-400";

  const totalTextClass =
    status === "OVER_CAP"
      ? "text-rose-400"
      : status === "OFFROLE"
      ? "text-amber-300"
      : "text-emerald-300";

  return (
    <div className="hextech-card rounded-2xl border border-[#C89B3C]/30 p-5">
      {showHeader && (
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div className="flex items-center gap-3">
            <TeamAvatar team={team} size="sm" />
            <div>
              <h3 className="font-display text-base font-bold text-[#F0E6D2]">
                {team.name}
              </h3>
              <span className="text-[11px] font-bold tracking-wider text-sky-300/80 uppercase">
                [{team.tag}] • {activePlayers.length} v základu
                {subPlayers.length > 0 ? ` + ${subPlayers.length} sub` : ""}
              </span>
            </div>
          </div>

          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
              status === "OVER_CAP"
                ? "border-rose-500/60 bg-rose-500/20 text-rose-200"
                : status === "OFFROLE"
                ? "border-amber-500/60 bg-amber-500/20 text-amber-200"
                : "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {status === "OVER_CAP"
              ? "Moc vysoké elo"
              : status === "OFFROLE"
              ? "Offrole"
              : "V limitu"}
          </span>
        </div>
      )}

      {/* Player Bars (matching screenshot) */}
      {team.players.length === 0 ? (
        <div className="py-4 text-center text-xs text-slate-400">
          Tým nemá žádné hráče.
        </div>
      ) : (
        <div className="space-y-3">
          {activePlayers.map((player) => {
            const pts = getPlayerPoints(player, rankPoints, currentWeight, flexWeight);
            const widthPct =
              pts <= 0 ? 0 : Math.min(100, Math.max(3, (pts / maxPlayerScale) * 100));
            const rankMeta = RANK_MAP[player.rank] ?? RANK_MAP.UNRANKED;
            const peakMeta = player.peak_rank ? RANK_MAP[player.peak_rank] : null;
            const isCustom =
              player.custom_points !== null &&
              player.custom_points !== undefined;
            const isEditing = editingPlayerId === player.id;

            const patchRanks = (partial: Partial<PlayerRanksPatch>) =>
              onUpdatePlayerRanks?.(player.id, {
                rank: partial.rank ?? player.rank,
                peak_rank:
                  partial.peak_rank !== undefined
                    ? partial.peak_rank
                    : player.peak_rank ?? null,
                flex_rank:
                  partial.flex_rank !== undefined
                    ? partial.flex_rank
                    : player.flex_rank ?? null,
                flex_peak_rank:
                  partial.flex_peak_rank !== undefined
                    ? partial.flex_peak_rank
                    : player.flex_peak_rank ?? null,
              });

            return (
              <div key={player.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <RoleIcon role={player.role} className="h-3.5 w-3.5" />
                    <span className="truncate font-semibold text-slate-100">
                      {player.riot_id}
                    </span>
                    {onUpdatePlayerRanks ? (
                      <div className="flex flex-wrap items-center gap-1 text-[10px]">
                        <select
                          aria-label="Solo/Duo aktuální rank"
                          title="Solo/Duo aktuální rank"
                          value={player.rank}
                          onChange={(e) =>
                            patchRanks({ rank: e.target.value as PlayerRank })
                          }
                          className="rounded border border-sky-500/40 bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 outline-none focus:border-sky-400"
                        >
                          {PLAYER_RANKS.map((r) => (
                            <option key={r.value} value={r.value}>
                              Solo: {r.label}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Solo/Duo peak rank"
                          title="Solo/Duo peak rank"
                          value={player.peak_rank ?? ""}
                          onChange={(e) =>
                            patchRanks({
                              peak_rank: e.target.value
                                ? (e.target.value as PlayerRank)
                                : null,
                            })
                          }
                          className="rounded border border-purple-500/40 bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200 outline-none focus:border-purple-400"
                        >
                          <option value="">S-Peak: stejný</option>
                          {PLAYER_RANKS.map((r) => (
                            <option key={r.value} value={r.value}>
                              S-Peak: {r.label}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Flex aktuální rank"
                          title="Flex aktuální rank"
                          value={player.flex_rank ?? ""}
                          onChange={(e) =>
                            patchRanks({
                              flex_rank: e.target.value
                                ? (e.target.value as PlayerRank)
                                : null,
                            })
                          }
                          className="rounded border border-emerald-500/40 bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200 outline-none focus:border-emerald-400"
                        >
                          <option value="">Flex: žádný</option>
                          {PLAYER_RANKS.map((r) => (
                            <option key={r.value} value={r.value}>
                              Flex: {r.label}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Flex peak rank"
                          title="Flex peak rank"
                          value={player.flex_peak_rank ?? ""}
                          onChange={(e) =>
                            patchRanks({
                              flex_peak_rank: e.target.value
                                ? (e.target.value as PlayerRank)
                                : null,
                            })
                          }
                          className="rounded border border-teal-500/40 bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold text-teal-200 outline-none focus:border-teal-400"
                        >
                          <option value="">F-Peak: žádný</option>
                          {PLAYER_RANKS.map((r) => (
                            <option key={r.value} value={r.value}>
                              F-Peak: {r.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <span className="hidden text-[11px] text-slate-400 sm:inline">
                        ({rankMeta.label}
                        {peakMeta && player.peak_rank !== player.rank
                          ? ` • Peak: ${peakMeta.label}`
                          : ""}
                        )
                      </span>
                    )}
                    {isCustom && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        ručně
                      </span>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={draftValue}
                        onChange={(e) => setDraftValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit(player.id);
                          if (e.key === "Escape") setEditingPlayerId(null);
                        }}
                        autoFocus
                        className="w-16 rounded border border-[#C89B3C] bg-slate-950 px-1.5 py-0.5 text-right text-xs font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingId === player.id}
                        onClick={() => saveEdit(player.id)}
                        className="rounded bg-emerald-500 p-1 text-slate-950"
                        title="Uložit vlastní body"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          disabled={savingId === player.id}
                          onClick={() => resetToRankDefault(player.id)}
                          className="rounded border border-slate-700 p-1 text-sky-300 hover:text-white"
                          title="Vrátit výchozí body podle ranku"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingPlayerId(null)}
                        className="rounded border border-slate-700 p-1 text-slate-400 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold tabular-nums text-slate-200">
                        {formatPoints(pts)}
                      </span>
                      {onUpdatePlayerPoints && (
                        <button
                          type="button"
                          onClick={() => startEdit(player)}
                          title="Upravit individuální body hráče"
                          className="rounded p-0.5 text-slate-500 transition hover:bg-slate-800 hover:text-amber-300"
                        >
                          <Edit2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Horizontal player strength bar */}
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/90">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: rankMeta.dotColor,
                      boxShadow: `0 0 10px ${rankMeta.dotColor}66`,
                    }}
                  />
                </div>
              </div>
            );
          })}

          {subPlayers.length > 0 && (
            <div className="pt-1">
              <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                Náhradníci (nezapočítáno do základu)
              </div>
              {subPlayers.map((player) => {
                const pts = getPlayerPoints(player, rankPoints, currentWeight, flexWeight);
                const patchSub = (partial: Partial<PlayerRanksPatch>) =>
                  onUpdatePlayerRanks?.(player.id, {
                    rank: partial.rank ?? player.rank,
                    peak_rank:
                      partial.peak_rank !== undefined
                        ? partial.peak_rank
                        : player.peak_rank ?? null,
                    flex_rank:
                      partial.flex_rank !== undefined
                        ? partial.flex_rank
                        : player.flex_rank ?? null,
                    flex_peak_rank:
                      partial.flex_peak_rank !== undefined
                        ? partial.flex_peak_rank
                        : player.flex_peak_rank ?? null,
                  });
                return (
                  <div
                    key={player.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-0.5 text-xs text-slate-400"
                  >
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <RoleIcon role={player.role} className="h-3 w-3" />
                      {player.riot_id}
                      {onUpdatePlayerRanks && (
                        <>
                          <select
                            aria-label="Solo rank náhradníka"
                            value={player.rank}
                            onChange={(e) =>
                              patchSub({ rank: e.target.value as PlayerRank })
                            }
                            className="rounded border border-sky-500/35 bg-slate-950 px-1 py-0.5 text-[10px] text-sky-200 outline-none"
                          >
                            {PLAYER_RANKS.map((r) => (
                              <option key={r.value} value={r.value}>
                                Solo: {r.label}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Flex rank náhradníka"
                            value={player.flex_rank ?? ""}
                            onChange={(e) =>
                              patchSub({
                                flex_rank: e.target.value
                                  ? (e.target.value as PlayerRank)
                                  : null,
                              })
                            }
                            className="rounded border border-emerald-500/35 bg-slate-950 px-1 py-0.5 text-[10px] text-emerald-200 outline-none"
                          >
                            <option value="">Flex: žádný</option>
                            {PLAYER_RANKS.map((r) => (
                              <option key={r.value} value={r.value}>
                                Flex: {r.label}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                    </span>
                    <span className="tabular-nums">{formatPoints(pts)} b.</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Divider & Summary KPIs (matching screenshot layout) */}
      <div className="mt-5 border-t border-slate-800/90 pt-4">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-[11px] text-slate-400">Celková síla týmu</div>
            <div className={`mt-0.5 text-xl font-extrabold tabular-nums ${totalTextClass}`}>
              {formatPoints(totalPoints)} b.
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-400">Offrole hranice</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums text-amber-200">
              {formatPoints(safeOffrole)} b.
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-400">Povolené maximum</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums text-slate-100">
              {formatPoints(safeMax)} b.
            </div>
          </div>
        </div>

        {/* Multi-zone Threshold Gauge Bar */}
        <div className="relative mt-4 h-5 w-full overflow-hidden rounded-full bg-slate-800/90">
          {/* Zone 2: Offrole zone (offrole .. max) */}
          <div
            className="absolute inset-y-0 bg-amber-500/20"
            style={{
              left: `${offrolePct}%`,
              width: `${Math.max(0, maxPct - offrolePct)}%`,
            }}
          />
          {/* Zone 3: Over-cap zone (max .. gaugeMax) */}
          <div
            className="absolute inset-y-0 right-0 bg-rose-500/25"
            style={{ left: `${maxPct}%` }}
          />

          {/* Filled Team Total Bar */}
          <div
            className={`absolute inset-y-1 left-0 rounded-full transition-all duration-300 ${barColorClass}`}
            style={{ width: `${totalPct}%` }}
          />

          {/* Dashed marker 1: Offrole threshold */}
          <div
            className="absolute inset-y-0 w-0 border-l-2 border-dashed border-amber-300/90"
            style={{ left: `${offrolePct}%` }}
            title={`Offrole hranice: ${formatPoints(safeOffrole)} b.`}
          />

          {/* Dashed marker 2: Max threshold */}
          <div
            className="absolute inset-y-0 w-0 border-l-2 border-dashed border-white/90"
            style={{ left: `${maxPct}%` }}
            title={`Povolené maximum: ${formatPoints(safeMax)} b.`}
          />
        </div>

        {/* Scale labels */}
        <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-slate-400">
          <span>0 b.</span>
          <span className="text-amber-300/90">
            Offrole: {formatPoints(safeOffrole)} b.
          </span>
          <span className="text-slate-200">
            Limit: {formatPoints(safeMax)} b.
          </span>
          <span>{gaugeMax} b.</span>
        </div>

        {/* Alert status line */}
        <div className="mt-3 text-xs font-medium">
          {status === "OVER_CAP" ? (
            <div className="flex items-center gap-2 text-rose-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                Tým překračuje maximální limit o{" "}
                <strong>{formatPoints(totalPoints - safeMax)} b.</strong> (příliš
                vysoké elo pro turnaj).
              </span>
            </div>
          ) : status === "OFFROLE" ? (
            <div className="flex items-center gap-2 text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Tým překračuje offrole hranici o{" "}
                <strong>{formatPoints(totalPoints - safeOffrole)} b.</strong>{" "}
                (vyžaduje offrole).
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Tým je v limitu (rezerva{" "}
                <strong>{formatPoints(safeOffrole - totalPoints)} b.</strong> do
                offrole).
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
