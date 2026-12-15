"use client";

import { useEffect } from "react";
import { AlertCircle, AlertTriangle, Crown, ExternalLink, Users, X } from "lucide-react";
import type { Team, TournamentSettings } from "@/lib/types";
import { formatPoints, getTeamEloStatus } from "@/lib/constants";
import { RoleIcon } from "./RoleIcon";
import { RankBadge } from "./RankBadge";
import { TeamAvatar } from "./TeamAvatar";

interface TeamDetailModalProps {
  team: Team | null;
  settings?: TournamentSettings;
  onClose: () => void;
}

function getProfileLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    if (host.includes("op.gg")) return "OP.GG";
    if (host.includes("u.gg")) return "U.GG";
    if (host.includes("dpm.lol")) return "DPM.LOL";
    if (host.includes("porofessor")) return "Porofessor";
    if (host.includes("leagueofgraphs")) return "LoG";
    return "Profil";
  } catch {
    return "OP.GG / Profil";
  }
}

export function TeamDetailModal({ team, settings, onClose }: TeamDetailModalProps) {
  useEffect(() => {
    if (!team) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [team, onClose]);

  if (!team) return null;

  const elo =
    settings && settings.show_public_elo_warnings !== false
      ? getTeamEloStatus(team, settings)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-modal-title"
      onClick={onClose}
    >
      <div
        className="hextech-card relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[#C89B3C]/45"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top accent bar */}
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg, ${team.color}, #C89B3C, #38BDF8)`,
          }}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-700/60 px-6 py-5">
          <div className="flex items-center gap-4">
            <TeamAvatar team={team} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded-md border px-2 py-0.5 text-xs font-bold tracking-widest uppercase"
                  style={{
                    borderColor: `${team.color}70`,
                    backgroundColor: `${team.color}20`,
                    color: "#F8FAFC",
                  }}
                >
                  [{team.tag}]
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-sky-200/80">
                  <Users className="h-3.5 w-3.5" />
                  {team.players.length}{" "}
                  {team.players.length === 1
                    ? "hráč"
                    : team.players.length >= 2 && team.players.length <= 4
                    ? "hráči"
                    : "hráčů"}
                </span>

                {elo?.status === "OVER_CAP" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/70 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
                    <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                    Moc vysoké elo ({formatPoints(elo.totalPoints)} b.)
                  </span>
                )}

                {elo?.status === "OFFROLE" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                    Offrole ({formatPoints(elo.totalPoints)} b.)
                  </span>
                )}
              </div>
              <h2
                id="team-modal-title"
                className="font-display mt-1 text-2xl font-bold tracking-wide text-[#F0E6D2]"
              >
                {team.name}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít detail týmu"
            className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-2 text-slate-400 transition hover:border-amber-400/50 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Roster list */}
        <div className="max-h-[65vh] overflow-y-auto px-6 py-5">
          {elo?.status === "OVER_CAP" && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/55 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>
                <strong>Moc vysoké elo:</strong> Celková síla týmu je{" "}
                <strong>{formatPoints(elo.totalPoints)} b.</strong> (povolené
                maximum je {formatPoints(elo.maxLimit)} b.). Tým v této sestavě
                překračuje limit turnaje.
              </span>
            </div>
          )}

          {elo?.status === "OFFROLE" && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-400/55 bg-amber-500/15 px-4 py-3 text-xs font-medium text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                <strong>Offrole:</strong> Celková síla týmu je{" "}
                <strong>{formatPoints(elo.totalPoints)} b.</strong> (překračuje
                offrole hranici {formatPoints(elo.offroleLimit)} b.) – hráči
                musí hrát offrole.
              </span>
            </div>
          )}

          <h3 className="mb-3 text-xs font-semibold tracking-widest text-sky-300/80 uppercase">
            Soupiska týmu
          </h3>

          {team.players.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-900/40 px-4 py-8 text-center text-sm text-slate-400">
              Tento tým zatím nemá zapsané žádné hráče.
            </div>
          ) : (
            <div className="space-y-2.5">
              {team.players.map((player) => (
                <div
                  key={player.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border px-4 py-3 transition sm:flex-row sm:items-center ${
                    player.is_captain
                      ? "border-[#C89B3C]/65 bg-gradient-to-r from-[#C89B3C]/12 via-slate-900/65 to-slate-900/55 shadow-[0_0_20px_-10px_rgba(200,155,60,0.65)] hover:border-[#F0C75E]/80"
                      : "border-slate-700/60 bg-slate-900/55 hover:border-[#C89B3C]/40"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-[#091428]/90 ${
                        player.is_captain
                          ? "border-[#F0C75E]/60 shadow-[0_0_12px_-3px_rgba(200,155,60,0.6)]"
                          : "border-[#C89B3C]/30"
                      }`}
                    >
                      <RoleIcon role={player.role} className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-100">
                          {player.riot_id}
                        </span>
                        {player.is_captain && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border border-[#F0C75E]/55 bg-[#C89B3C]/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#F7DC88] uppercase shadow-[0_0_10px_-3px_rgba(200,155,60,0.7)]"
                            title="Kapitán týmu"
                          >
                            <Crown className="h-3 w-3 text-[#F0C75E]" />
                            Kapitán
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5">
                        <RoleIcon role={player.role} className="h-3.5 w-3.5" showLabel />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                    <RankBadge rank={player.rank} />
                    {player.peak_rank && player.peak_rank !== player.rank && (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-purple-400/35 bg-purple-500/10 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                        <span className="text-[10px] text-purple-300/80 uppercase">Peak</span>
                        <RankBadge rank={player.peak_rank} compact />
                      </div>
                    )}

                    {player.profile_url && (
                      <a
                        href={player.profile_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:border-sky-300/70 hover:bg-sky-500/25 hover:text-white"
                      >
                        <span>{getProfileLabel(player.profile_url)}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
