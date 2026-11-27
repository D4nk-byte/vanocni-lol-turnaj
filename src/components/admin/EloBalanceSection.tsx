"use client";

import { useState } from "react";
import { BarChart3, RotateCcw, Save } from "lucide-react";
import type {
  PlayerRank,
  RankPointsMap,
  Team,
  TournamentSettings,
} from "@/lib/types";
import {
  DEFAULT_RANK_POINTS,
  getPlayerPoints,
  PLAYER_RANKS,
} from "@/lib/constants";
import { RankBadge } from "../RankBadge";
import { TeamEloChart } from "./TeamEloChart";

interface EloBalanceSectionProps {
  settings: TournamentSettings;
  teams: Team[];
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

export function EloBalanceSection({
  settings,
  teams,
  onReload,
  showToast,
}: EloBalanceSectionProps) {
  const [offroleThreshold, setOffroleThreshold] = useState<number>(
    settings.elo_offrole_threshold
  );
  const [maxThreshold, setMaxThreshold] = useState<number>(
    settings.elo_max_threshold
  );
  const [rankPoints, setRankPoints] = useState<RankPointsMap>({
    ...DEFAULT_RANK_POINTS,
    ...settings.rank_points,
  });
  const [saving, setSaving] = useState(false);

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tournament", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          elo_offrole_threshold: offroleThreshold,
          elo_max_threshold: maxThreshold,
          rank_points: rankPoints,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || "Uložení bodování selhalo.", "error");
        return;
      }
      await onReload();
      showToast("Bodování ranků a limity byly uloženy.");
    } finally {
      setSaving(false);
    }
  }

  function handleResetDefaults() {
    setOffroleThreshold(25);
    setMaxThreshold(28);
    setRankPoints({ ...DEFAULT_RANK_POINTS });
  }

  async function handleUpdatePlayerPoints(
    playerId: number,
    customPoints: number | null
  ) {
    const res = await fetch(`/api/players/${playerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ custom_points: customPoints }),
    });
    if (!res.ok) {
      showToast("Nepodařilo se upravit body hráče.", "error");
      return;
    }
    await onReload();
    showToast(
      customPoints === null
        ? "Hráči byly vráceny výchozí body podle ranku."
        : `Individuální body hráče nastaveny na ${customPoints} b.`
    );
  }

  function setRankVal(rank: PlayerRank, value: string) {
    const num = Number(value.replace(",", "."));
    setRankPoints((prev) => ({
      ...prev,
      [rank]: Number.isFinite(num) && num >= 0 ? num : 0,
    }));
  }

  // Compute summary counts using live state so admin sees instant preview while editing!
  const safeOffrole = Math.min(offroleThreshold, maxThreshold);
  const safeMax = Math.max(offroleThreshold, maxThreshold);

  let okCount = 0;
  let offroleCount = 0;
  let overCapCount = 0;

  for (const team of teams) {
    const total = team.players
      .filter((p) => p.role !== "SUB")
      .reduce((acc, p) => acc + getPlayerPoints(p, rankPoints), 0);
    if (total > safeMax) overCapCount++;
    else if (total > safeOffrole) offroleCount++;
    else okCount++;
  }

  return (
    <div className="space-y-6">
      {/* Configuration Card: 2 Thresholds + Rank Points */}
      <form onSubmit={handleSaveConfig} className="hextech-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F0E6D2]">
              <BarChart3 className="h-5 w-5 text-[#C89B3C]" />
              Nastavení bodování ranků a Elo limitů
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Nastavte bodovou hodnotu každého ranku a 2 hranice (Offrole a
              Maximální limit). Jednotlivým hráčům můžete body upravit i ručně
              přímo v grafu týmu níže.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/75 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Výchozí hodnoty
          </button>
        </div>

        {/* 2 Thresholds */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4">
            <label className="block text-xs font-bold tracking-wider text-amber-200 uppercase">
              1. Threshold – Offrole hranice (b.)
            </label>
            <p className="mt-0.5 text-[11px] text-amber-100/70">
              Při překročení této hranice musí tým hrát offrole.
            </p>
            <input
              type="number"
              step="0.1"
              min="0"
              value={offroleThreshold}
              onChange={(e) => setOffroleThreshold(Number(e.target.value) || 0)}
              className="mt-2.5 w-full rounded-xl border border-amber-500/50 bg-slate-950/90 px-3.5 py-2 text-base font-bold text-amber-200 outline-none focus:border-amber-400"
            />
          </div>

          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4">
            <label className="block text-xs font-bold tracking-wider text-rose-200 uppercase">
              2. Threshold – Maximální povolené elo (b.)
            </label>
            <p className="mt-0.5 text-[11px] text-rose-100/70">
              Při překročení má tým příliš vysoké elo a nemůže v této sestavě hrát.
            </p>
            <input
              type="number"
              step="0.1"
              min="0"
              value={maxThreshold}
              onChange={(e) => setMaxThreshold(Number(e.target.value) || 0)}
              className="mt-2.5 w-full rounded-xl border border-rose-500/50 bg-slate-950/90 px-3.5 py-2 text-base font-bold text-rose-200 outline-none focus:border-rose-400"
            />
          </div>
        </div>

        {/* Rank Points Grid */}
        <div className="mt-5">
          <div className="mb-2.5 text-xs font-semibold tracking-wider text-sky-200/80 uppercase">
            Body podle ranku
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {PLAYER_RANKS.map((r) => (
              <div
                key={r.value}
                className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
              >
                <RankBadge rank={r.value} compact />
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={rankPoints[r.value]}
                  onChange={(e) => setRankVal(r.value, e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm font-bold text-white outline-none focus:border-[#C89B3C]"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Ukládám..." : "Uložit bodování a limity"}</span>
          </button>
        </div>
      </form>

      {/* Summary Badges */}
      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-emerald-200">
          V limitu: {okCount}
        </span>
        <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3.5 py-1.5 text-amber-200">
          Offrole: {offroleCount}
        </span>
        <span className="rounded-full border border-rose-500/45 bg-rose-500/15 px-3.5 py-1.5 text-rose-200">
          Přes maximum: {overCapCount}
        </span>
      </div>

      {/* Team Elo Charts Grid */}
      {teams.length === 0 ? (
        <div className="hextech-card rounded-2xl p-10 text-center text-sm text-slate-400">
          Zatím nejsou zapsány žádné týmy.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {teams.map((team) => (
            <TeamEloChart
              key={team.id}
              team={team}
              rankPoints={rankPoints}
              offroleThreshold={offroleThreshold}
              maxThreshold={maxThreshold}
              onUpdatePlayerPoints={handleUpdatePlayerPoints}
            />
          ))}
        </div>
      )}
    </div>
  );
}
