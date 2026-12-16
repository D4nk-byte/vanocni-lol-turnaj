"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { PlayerRank, PlayerRole, TournamentSettings } from "@/lib/types";
import {
  DEFAULT_RANK_POINTS,
  formatPoints,
  getPlayerPoints,
  PLAYER_RANKS,
  RANK_MAP,
  ROLE_LABELS,
} from "@/lib/constants";
import { RoleIcon } from "./RoleIcon";
import { RankBadge } from "./RankBadge";

interface CheckerSlot {
  role: PlayerRole;
  riot_id: string;
  rank: PlayerRank;
  peak_rank: PlayerRank | null;
  flex_rank: PlayerRank | null;
  flex_peak_rank: PlayerRank | null;
  peak_is_all_time?: boolean;
  profile_url: string;
  lookupStatus?: "idle" | "loading" | "ok" | "error";
  lookupMsg?: string;
}

const DEFAULT_ROLES: PlayerRole[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

function createInitialSlots(): CheckerSlot[] {
  return DEFAULT_ROLES.map((role) => ({
    role,
    riot_id: "",
    rank: "UNRANKED",
    peak_rank: null,
    flex_rank: null,
    flex_peak_rank: null,
    profile_url: "",
    lookupStatus: "idle",
  }));
}

interface TeamCheckerClientProps {
  settings: TournamentSettings;
}

export function TeamCheckerClient({ settings }: TeamCheckerClientProps) {
  const [slots, setSlots] = useState<CheckerSlot[]>(createInitialSlots);
  const [loadingAll, setLoadingAll] = useState(false);

  const rankPoints = settings.rank_points ?? DEFAULT_RANK_POINTS;
  const currentWeight = settings.elo_current_weight ?? 60;
  const flexWeight = settings.elo_flex_weight ?? 100;
  const peakYears = settings.elo_peak_years ?? 2;
  const safeOffrole = Math.min(
    settings.elo_offrole_threshold ?? 25,
    settings.elo_max_threshold ?? 28
  );
  const safeMax = Math.max(
    settings.elo_offrole_threshold ?? 25,
    settings.elo_max_threshold ?? 28
  );

  function updateSlot(index: number, patch: Partial<CheckerSlot>) {
    setSlots((prev) =>
      prev.map((s, idx) => (idx === index ? { ...s, ...patch } : s))
    );
  }

  async function lookupSlot(index: number, currentRiotId?: string) {
    const riotId = (currentRiotId ?? slots[index].riot_id).trim();
    if (!riotId) return;

    updateSlot(index, { lookupStatus: "loading", lookupMsg: undefined });
    try {
      const res = await fetch("/api/team-checker/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ riot_id: riotId }),
      });
      const json = await res.json();
      if (!res.ok) {
        updateSlot(index, {
          lookupStatus: "error",
          lookupMsg: json.error || "Profil nebyl nalezen.",
        });
        return;
      }
      updateSlot(index, {
        rank: json.rank as PlayerRank,
        peak_rank: (json.peak_rank as PlayerRank | null) ?? null,
        flex_rank: (json.flex_rank as PlayerRank | null) ?? null,
        flex_peak_rank: (json.flex_peak_rank as PlayerRank | null) ?? null,
        peak_is_all_time: Boolean(json.peak_is_all_time),
        profile_url: json.profile_url || "",
        lookupStatus: "ok",
        lookupMsg: json.details,
      });
    } catch {
      updateSlot(index, {
        lookupStatus: "error",
        lookupMsg: "Chyba při komunikaci s OP.GG.",
      });
    }
  }

  async function handleLookupAll() {
    const filledIndices = slots
      .map((s, idx) => (s.riot_id.trim() ? idx : -1))
      .filter((idx) => idx >= 0);

    if (filledIndices.length === 0) return;
    setLoadingAll(true);
    try {
      await Promise.all(
        filledIndices.map((idx) => lookupSlot(idx, slots[idx].riot_id))
      );
    } finally {
      setLoadingAll(false);
    }
  }

  function handleReset() {
    setSlots(createInitialSlots());
  }

  const slotPoints = slots.map((s) =>
    getPlayerPoints(
      {
        rank: s.rank,
        peak_rank: s.peak_rank,
        flex_rank: s.flex_rank,
        flex_peak_rank: s.flex_peak_rank,
        peak_is_all_time: s.peak_is_all_time,
        custom_points: null,
      },
      rankPoints,
      currentWeight,
      flexWeight
    )
  );

  const totalPoints =
    Math.round(slotPoints.reduce((acc, p) => acc + p, 0) * 100) / 100;

  const status: "OK" | "OFFROLE" | "OVER_CAP" =
    totalPoints > safeMax
      ? "OVER_CAP"
      : totalPoints > safeOffrole
      ? "OFFROLE"
      : "OK";

  const hasBannedRank = slots.some((s) =>
    [s.rank, s.peak_rank, s.flex_rank, s.flex_peak_rank].some(
      (r) => r === "GRANDMASTER" || r === "CHALLENGER"
    )
  );

  const masterCount = slots.filter((s) =>
    [s.rank, s.peak_rank, s.flex_rank, s.flex_peak_rank].some(
      (r) =>
        r === "MASTER_0_99" ||
        r === "MASTER_100_299" ||
        r === "MASTER_300_499"
    )
  ).length;

  const gaugeMax = Math.max(
    Math.ceil((safeMax * 1.28) / 2) * 2,
    Math.ceil((totalPoints * 1.12) / 2) * 2,
    10
  );
  const offrolePct = Math.min(100, (safeOffrole / gaugeMax) * 100);
  const maxPct = Math.min(100, (safeMax / gaugeMax) * 100);
  const totalPct = Math.min(100, (totalPoints / gaugeMax) * 100);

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

  const anyRiotIdFilled = slots.some((s) => s.riot_id.trim().length > 0);

  return (
    <div className="space-y-6">
      {/* Live Rules Summary Pills */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-sky-400/40 bg-sky-500/10 px-3 py-1 font-semibold text-sky-200">
          Poměr: Aktuální {currentWeight} % / Peak {100 - currentWeight} %
        </span>
        <span className="rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-200">
          Flex hodnota: {flexWeight} %
        </span>
        <span className="rounded-full border border-purple-400/40 bg-purple-500/10 px-3 py-1 font-semibold text-purple-200">
          Peak období:{" "}
          {peakYears === 0
            ? "celá historie"
            : `poslední ${peakYears} ${
                peakYears === 1 ? "rok" : peakYears <= 4 ? "roky" : "let"
              }`}
        </span>
        <span className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 font-semibold text-amber-200">
          Offrole: &gt; {formatPoints(safeOffrole)} b.
        </span>
        <span className="rounded-full border border-rose-400/40 bg-rose-500/10 px-3 py-1 font-semibold text-rose-200">
          Maximum: {formatPoints(safeMax)} b.
        </span>
      </div>

      {/* Team Input Card */}
      <section className="hextech-card rounded-3xl border border-[#C89B3C]/35 p-5 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F0E6D2] sm:text-xl">
              Sestava týmu (5 hráčů)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
              Zadejte Riot ID (např. <code className="text-sky-300">Hráč#EUNE</code>) a načtěte ranky automaticky z OP.GG, nebo je rovnou vyberte ručně.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loadingAll || !anyRiotIdFilled}
              onClick={handleLookupAll}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-50"
            >
              {loadingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Načíst celý tým z OP.GG</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/75 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Vymazat</span>
            </button>
          </div>
        </div>

        <div className="space-y-3.5">
          {slots.map((slot, idx) => {
            const pts = slotPoints[idx];
            const widthPct =
              pts <= 0 ? 0 : Math.min(100, Math.max(3, (pts / 12) * 100));
            const rankMeta = RANK_MAP[slot.rank] ?? RANK_MAP.UNRANKED;

            return (
              <div
                key={slot.role}
                className="rounded-2xl border border-slate-800/90 bg-slate-950/60 p-4 transition hover:border-[#C89B3C]/40"
              >
                {/* Row 1: Role + Riot ID + OP.GG button + Points */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex w-24 shrink-0 items-center gap-2 rounded-lg border border-[#C89B3C]/30 bg-slate-900/90 px-2.5 py-1.5">
                    <RoleIcon role={slot.role} className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-bold text-[#F0E6D2]">
                      {ROLE_LABELS[slot.role]}
                    </span>
                  </div>

                  <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
                    <input
                      type="text"
                      value={slot.riot_id}
                      onChange={(e) =>
                        updateSlot(idx, { riot_id: e.target.value })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void lookupSlot(idx);
                        }
                      }}
                      placeholder="Riot ID (např. Nick#EUNE)"
                      className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs text-white outline-none focus:border-[#C89B3C]"
                    />
                    <button
                      type="button"
                      disabled={
                        slot.lookupStatus === "loading" || !slot.riot_id.trim()
                      }
                      onClick={() => lookupSlot(idx)}
                      title="Načíst aktuální a peak rank z OP.GG"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#C89B3C]/50 bg-[#C89B3C]/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-[#C89B3C]/25 disabled:opacity-45"
                    >
                      {slot.lookupStatus === "loading" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>OP.GG</span>
                    </button>

                    {slot.profile_url && (
                      <a
                        href={slot.profile_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Otevřít profil na OP.GG"
                        className="inline-flex shrink-0 items-center rounded-lg border border-sky-400/40 bg-sky-500/10 p-1.5 text-sky-300 transition hover:bg-sky-500/20"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>

                  <span className="min-w-[74px] shrink-0 rounded-lg border border-slate-700/80 bg-slate-900/95 px-3 py-1.5 text-right text-xs font-extrabold tabular-nums text-[#F0E6D2]">
                    {formatPoints(pts)} b.
                  </span>
                </div>

                {/* Row 2: 4 aligned Rank dropdowns (Solo, S-Peak, Flex, F-Peak) */}
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <select
                    aria-label={`${ROLE_LABELS[slot.role]} Solo/Duo aktuální rank`}
                    value={slot.rank}
                    onChange={(e) =>
                      updateSlot(idx, { rank: e.target.value as PlayerRank })
                    }
                    className="w-full rounded-lg border border-sky-500/40 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-sky-200 outline-none focus:border-sky-400"
                  >
                    {PLAYER_RANKS.map((r) => (
                      <option key={r.value} value={r.value}>
                        Solo: {r.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`${ROLE_LABELS[slot.role]} Solo/Duo peak rank`}
                    value={slot.peak_rank ?? ""}
                    onChange={(e) =>
                      updateSlot(idx, {
                        peak_rank: e.target.value
                          ? (e.target.value as PlayerRank)
                          : null,
                      })
                    }
                    className="w-full rounded-lg border border-purple-500/40 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-purple-200 outline-none focus:border-purple-400"
                  >
                    <option value="">S-Peak: stejný</option>
                    {PLAYER_RANKS.map((r) => (
                      <option key={r.value} value={r.value}>
                        S-Peak: {r.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`${ROLE_LABELS[slot.role]} Flex aktuální rank`}
                    value={slot.flex_rank ?? ""}
                    onChange={(e) =>
                      updateSlot(idx, {
                        flex_rank: e.target.value
                          ? (e.target.value as PlayerRank)
                          : null,
                      })
                    }
                    className="w-full rounded-lg border border-emerald-500/40 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 outline-none focus:border-emerald-400"
                  >
                    <option value="">Flex: žádný</option>
                    {PLAYER_RANKS.map((r) => (
                      <option key={r.value} value={r.value}>
                        Flex: {r.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`${ROLE_LABELS[slot.role]} Flex peak rank`}
                    value={slot.flex_peak_rank ?? ""}
                    onChange={(e) =>
                      updateSlot(idx, {
                        flex_peak_rank: e.target.value
                          ? (e.target.value as PlayerRank)
                          : null,
                      })
                    }
                    className="w-full rounded-lg border border-teal-500/40 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-teal-200 outline-none focus:border-teal-400"
                  >
                    <option value="">F-Peak: žádný</option>
                    {PLAYER_RANKS.map((r) => (
                      <option key={r.value} value={r.value}>
                        F-Peak: {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Lookup feedback if any */}
                {slot.lookupMsg && (
                  <div
                    className={`mt-1.5 text-[11px] ${
                      slot.lookupStatus === "error"
                        ? "text-rose-300"
                        : "text-sky-300/80"
                    }`}
                  >
                    {slot.lookupMsg}
                  </div>
                )}

                {/* Individual 0–12 b. strength bar */}
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: rankMeta.dotColor,
                      boxShadow: `0 0 8px ${rankMeta.dotColor}66`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Result Card */}
      <section className="hextech-card overflow-hidden rounded-3xl border border-[#C89B3C]/45">
        <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-[#C89B3C] to-rose-500" />
        <div className="p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-extrabold tracking-wide text-[#F0E6D2] sm:text-xl">
              Výsledek kontroly týmu
            </h2>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold uppercase ${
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

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="text-xs text-slate-400">Celková síla týmu</div>
              <div
                className={`mt-1 text-3xl font-extrabold tabular-nums ${totalTextClass}`}
              >
                {formatPoints(totalPoints)} b.
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="text-xs text-slate-400">Offrole hranice</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-amber-200">
                {formatPoints(safeOffrole)} b.
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="text-xs text-slate-400">Povolené maximum</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-100">
                {formatPoints(safeMax)} b.
              </div>
            </div>
          </div>

          {/* Multi-zone Threshold Gauge */}
          <div className="relative mt-5 h-5 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div
              className="absolute inset-y-0 bg-amber-500/20"
              style={{
                left: `${offrolePct}%`,
                width: `${Math.max(0, maxPct - offrolePct)}%`,
              }}
            />
            <div
              className="absolute inset-y-0 right-0 bg-rose-500/25"
              style={{ left: `${maxPct}%` }}
            />
            <div
              className={`absolute inset-y-1 left-0 rounded-full transition-all duration-300 ${barColorClass}`}
              style={{ width: `${totalPct}%` }}
            />
            <div
              className="absolute inset-y-0 w-0 border-l-2 border-dashed border-amber-300/90"
              style={{ left: `${offrolePct}%` }}
            />
            <div
              className="absolute inset-y-0 w-0 border-l-2 border-dashed border-white/90"
              style={{ left: `${maxPct}%` }}
            />
          </div>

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

          {/* Verdict + extra rule warnings */}
          <div className="mt-4 space-y-2.5 text-sm font-medium">
            {status === "OVER_CAP" ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-3 text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>
                  Tým překračuje maximální povolený limit o{" "}
                  <strong>{formatPoints(totalPoints - safeMax)} b.</strong> – v
                  této sestavě nemůže nastoupit a je potřeba ji upravit.
                </span>
              </div>
            ) : status === "OFFROLE" ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  Tým překračuje offrole hranici o{" "}
                  <strong>{formatPoints(totalPoints - safeOffrole)} b.</strong>{" "}
                  (je v povoleném maximu, ale platí omezení / offrole).
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Tým je v limitu! Rezerva{" "}
                  <strong>{formatPoints(safeOffrole - totalPoints)} b.</strong>{" "}
                  do offrole hranice a{" "}
                  <strong>{formatPoints(safeMax - totalPoints)} b.</strong> do
                  maxima.
                </span>
              </div>
            )}

            {hasBannedRank && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/55 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>
                  <strong>Pozor na HIGH ELO RULE:</strong> V sestavě je hráč s
                  rankem <strong>Grandmaster</strong> nebo{" "}
                  <strong>Challenger</strong>, kteří mají zákaz účasti v turnaji.
                </span>
              </div>
            )}

            {masterCount > 2 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/45 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  <strong>Upozornění:</strong> V sestavě jsou{" "}
                  <strong>{masterCount}</strong> hráči s rankem Master (doporučené
                  maximum v jednom týmu jsou 2).
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Rank Points Reference Card */}
      <section className="hextech-card overflow-hidden rounded-3xl border border-[#C89B3C]/35">
        <div className="h-0.5 w-full bg-gradient-to-r from-sky-400 via-[#C89B3C] to-rose-500" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-widest text-sky-300/80 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" />
                <span>Aktuální nastavení turnaje</span>
              </div>
              <h2 className="font-display hextech-gold-text mt-0.5 text-lg font-extrabold tracking-wide sm:text-xl">
                Bodové ohodnocení ranků
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-slate-300">
                Aktuální: <strong className="text-sky-200">{Math.round(currentWeight)} %</strong>
              </span>
              <span className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-slate-300">
                Peak ({Math.round(peakYears)} r.):{" "}
                <strong className="text-sky-200">{Math.round(100 - currentWeight)} %</strong>
              </span>
              <span className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-slate-300">
                FlexQ: <strong className="text-sky-200">{Math.round(flexWeight)} %</strong>
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {PLAYER_RANKS.map((r) => {
              const pts = rankPoints[r.value] ?? DEFAULT_RANK_POINTS[r.value];
              const isBanned =
                r.value === "GRANDMASTER" ||
                r.value === "CHALLENGER" ||
                pts >= 900;
              const isMaster =
                r.value === "MASTER_0_99" ||
                r.value === "MASTER_100_299" ||
                r.value === "MASTER_300_499";
              return (
                <div
                  key={r.value}
                  className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/70 px-3.5 py-2.5 transition hover:border-[#C89B3C]/45"
                >
                  <div
                    className="absolute inset-y-0 left-0 w-1"
                    style={{ backgroundColor: r.dotColor }}
                  />
                  <div className="pl-1">
                    <RankBadge rank={r.value} compact />
                  </div>
                  {isBanned ? (
                    <span className="shrink-0 whitespace-nowrap rounded-lg border border-rose-500/50 bg-rose-500/15 px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-rose-300 uppercase">
                      Zákaz
                    </span>
                  ) : (
                    <span className="shrink-0 whitespace-nowrap rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#F0E6D2]">
                      {formatPoints(pts)}
                      {isMaster ? "+" : ""} b.
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
