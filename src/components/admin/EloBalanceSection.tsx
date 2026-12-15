"use client";

import { useState } from "react";
import { BarChart3, Eye, EyeOff, RotateCcw, Save } from "lucide-react";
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
  const [currentWeight, setCurrentWeight] = useState<number>(
    settings.elo_current_weight ?? 60
  );
  const [peakYears, setPeakYears] = useState<number>(
    settings.elo_peak_years ?? 2
  );
  const [flexWeight, setFlexWeight] = useState<number>(
    settings.elo_flex_weight ?? 100
  );
  const [showPublicWarnings, setShowPublicWarnings] = useState<boolean>(
    settings.show_public_elo_warnings !== false
  );
  const [togglingPublicWarnings, setTogglingPublicWarnings] = useState(false);
  const [rankPoints, setRankPoints] = useState<RankPointsMap>({
    ...DEFAULT_RANK_POINTS,
    ...settings.rank_points,
  });
  const [saving, setSaving] = useState(false);

  const peakWeight = Math.round((100 - currentWeight) * 100) / 100;

  function updateCurrentWeight(val: number) {
    if (!Number.isFinite(val)) return;
    setCurrentWeight(Math.min(100, Math.max(0, Math.round(val))));
  }

  function updateFlexWeight(val: number) {
    if (!Number.isFinite(val)) return;
    setFlexWeight(Math.min(100, Math.max(0, Math.round(val))));
  }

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
          elo_current_weight: currentWeight,
          elo_peak_years: peakYears,
          elo_flex_weight: flexWeight,
          show_public_elo_warnings: showPublicWarnings,
          rank_points: rankPoints,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || "Uložení bodování selhalo.", "error");
        return;
      }
      await onReload();
      showToast("Bodování ranků, poměry, období peaku a limity byly uloženy.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublicWarnings() {
    const nextVal = !showPublicWarnings;
    setTogglingPublicWarnings(true);
    setShowPublicWarnings(nextVal);
    try {
      const res = await fetch("/api/admin/tournament", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ show_public_elo_warnings: nextVal }),
      });
      if (!res.ok) {
        setShowPublicWarnings(!nextVal);
        showToast("Nepodařilo se uložit viditelnost Elo upozornění.", "error");
        return;
      }
      await onReload();
      showToast(
        nextVal
          ? "Upozornění „Offrole“ a „Moc vysoké elo“ se uživatelům zobrazují."
          : "Upozornění „Offrole“ a „Moc vysoké elo“ jsou pro uživatele skrytá."
      );
    } finally {
      setTogglingPublicWarnings(false);
    }
  }

  function handleResetDefaults() {
    setOffroleThreshold(25);
    setMaxThreshold(28);
    setCurrentWeight(60);
    setPeakYears(2);
    setFlexWeight(100);
    setRankPoints({ ...DEFAULT_RANK_POINTS });
  }

  async function handleUpdatePlayerRanks(
    playerId: number,
    ranks: {
      rank: PlayerRank;
      peak_rank: PlayerRank | null;
      flex_rank: PlayerRank | null;
      flex_peak_rank: PlayerRank | null;
    }
  ) {
    const res = await fetch(`/api/players/${playerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ranks),
    });
    if (!res.ok) {
      showToast("Nepodařilo se upravit rank hráče.", "error");
      return;
    }
    await onReload();
    showToast("Solo/Flex ranky hráče byly uloženy.");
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
      .reduce(
        (acc, p) => acc + getPlayerPoints(p, rankPoints, currentWeight, flexWeight),
        0
      );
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

        {/* Public visibility toggle for Offrole / Over Cap warnings */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-3.5">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                showPublicWarnings
                  ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-700 bg-slate-800/80 text-slate-400"
              }`}
            >
              {showPublicWarnings ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </div>
            <div>
              <div className="text-sm font-bold text-slate-100">
                Zobrazovat uživatelům „Offrole“ a „Moc vysoké elo“
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                {showPublicWarnings
                  ? "Zapnuto – hráči na veřejném webu vidí žluté/červené štítky a upozornění u karet i v detailu týmu."
                  : "Vypnuto – varování a barevné zvýraznění limitů jsou skryté před uživateli (vidíte je jen zde v administraci)."}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={showPublicWarnings}
            disabled={togglingPublicWarnings}
            onClick={handleTogglePublicWarnings}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors disabled:opacity-60 ${
              showPublicWarnings
                ? "border-emerald-400/70 bg-emerald-500/80"
                : "border-slate-600 bg-slate-800"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                showPublicWarnings ? "translate-x-6" : "translate-x-1"
              }`}
            />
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

        {/* Ratio: Current Rank vs Peak Rank */}
        <div className="mt-4 rounded-xl border border-sky-500/35 bg-sky-500/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label className="block text-xs font-bold tracking-wider text-sky-200 uppercase">
                Poměr váhy: Aktuální rank vs. Peak rank
              </label>
              <p className="mt-0.5 text-[11px] text-sky-100/75">
                Výpočet: <strong className="text-white">(Aktuální × {currentWeight} %) + (Peak × {peakWeight} %)</strong>. Pokud hráč nemá nastavený Peak rank, počítá se 100 % aktuálního ranku.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: "60 / 40", val: 60 },
                { label: "70 / 30", val: 70 },
                { label: "50 / 50", val: 50 },
                { label: "100 / 0", val: 100 },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => updateCurrentWeight(preset.val)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                    currentWeight === preset.val
                      ? "border-sky-300 bg-sky-400/25 text-white"
                      : "border-slate-700 bg-slate-900/80 text-slate-300 hover:border-sky-400/60"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-12">
            <div className="flex items-center gap-2 sm:col-span-3">
              <span className="text-xs font-semibold text-sky-200">Aktuální</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={currentWeight}
                onChange={(e) => updateCurrentWeight(Number(e.target.value))}
                className="w-20 rounded-lg border border-sky-400/50 bg-slate-950/90 px-2.5 py-1.5 text-center text-sm font-bold text-sky-200 outline-none focus:border-sky-300"
              />
              <span className="text-xs text-slate-400">%</span>
            </div>

            <div className="sm:col-span-6">
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={currentWeight}
                onChange={(e) => updateCurrentWeight(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-sky-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2 sm:col-span-3">
              <span className="text-xs font-semibold text-purple-200">Peak</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={peakWeight}
                onChange={(e) => updateCurrentWeight(100 - Number(e.target.value))}
                className="w-20 rounded-lg border border-purple-400/50 bg-slate-950/90 px-2.5 py-1.5 text-center text-sm font-bold text-purple-200 outline-none focus:border-purple-300"
              />
              <span className="text-xs text-slate-400">%</span>
            </div>
          </div>
        </div>

        {/* FlexQ vs Solo/Duo Weight + Peak Lookback Years */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* FlexQ Value % Slider */}
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-bold tracking-wider text-emerald-200 uppercase">
                  Hodnota FlexQ vůči Solo/Duo (%)
                </label>
                <p className="mt-0.5 text-[11px] text-emerald-100/75">
                  Solo/Duo = <strong>100 %</strong>, Flex ={" "}
                  <strong className="text-white">{flexWeight} %</strong> (počítá se vyšší z obou).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {[100, 80, 70, 50, 0].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => updateFlexWeight(v)}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                      flexWeight === v
                        ? "border-emerald-300 bg-emerald-400/25 text-white"
                        : "border-slate-700 bg-slate-900/80 text-slate-300 hover:border-emerald-400/60"
                    }`}
                  >
                    {v}%
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={flexWeight}
                onChange={(e) => updateFlexWeight(Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer accent-emerald-400"
              />
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={flexWeight}
                onChange={(e) => updateFlexWeight(Number(e.target.value))}
                className="w-20 rounded-lg border border-emerald-400/50 bg-slate-950/90 px-2.5 py-1.5 text-center text-sm font-bold text-emerald-200 outline-none focus:border-emerald-300"
              />
              <span className="text-xs text-slate-400">%</span>
            </div>
          </div>

          {/* Peak Lookback Years */}
          <div className="rounded-xl border border-purple-500/35 bg-purple-500/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-bold tracking-wider text-purple-200 uppercase">
                  Období pro Peak rank (OP.GG)
                </label>
                <p className="mt-0.5 text-[11px] text-purple-100/75">
                  {peakYears === 0
                    ? "Při načítání z OP.GG se bere nejvyšší rank za celou historii (all-time)."
                    : `Při načítání z OP.GG se bere nejvyšší rank za posledních ${peakYears} ${
                        peakYears === 1 ? "rok" : peakYears <= 4 ? "roky" : "let"
                      }.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { label: "1 rok", val: 1 },
                  { label: "2 roky", val: 2 },
                  { label: "3 roky", val: 3 },
                  { label: "Vše", val: 0 },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setPeakYears(opt.val)}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                      peakYears === opt.val
                        ? "border-purple-300 bg-purple-400/25 text-white"
                        : "border-slate-700 bg-slate-900/80 text-slate-300 hover:border-purple-400/60"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2.5">
              <span className="text-xs font-semibold text-purple-200">
                Počet let (0 = vše):
              </span>
              <input
                type="number"
                min="0"
                max="15"
                step="1"
                value={peakYears}
                onChange={(e) =>
                  setPeakYears(Math.max(0, Math.round(Number(e.target.value) || 0)))
                }
                className="w-20 rounded-lg border border-purple-400/50 bg-slate-950/90 px-2.5 py-1.5 text-center text-sm font-bold text-purple-200 outline-none focus:border-purple-300"
              />
            </div>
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
              currentWeight={currentWeight}
              flexWeight={flexWeight}
              onUpdatePlayerPoints={handleUpdatePlayerPoints}
              onUpdatePlayerRanks={handleUpdatePlayerRanks}
            />
          ))}
        </div>
      )}
    </div>
  );
}
