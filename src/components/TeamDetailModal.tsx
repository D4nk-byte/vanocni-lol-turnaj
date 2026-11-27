"use client";

import { useEffect } from "react";
import { ExternalLink, Users, X } from "lucide-react";
import type { Team } from "@/lib/types";
import { RoleIcon } from "./RoleIcon";
import { RankBadge } from "./RankBadge";
import { TeamAvatar } from "./TeamAvatar";

interface TeamDetailModalProps {
  team: Team | null;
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

export function TeamDetailModal({ team, onClose }: TeamDetailModalProps) {
  useEffect(() => {
    if (!team) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [team, onClose]);

  if (!team) return null;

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
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-700/60 bg-slate-900/55 px-4 py-3 transition hover:border-[#C89B3C]/40 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#C89B3C]/30 bg-[#091428]/90">
                      <RoleIcon role={player.role} className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-100">
                        {player.riot_id}
                      </div>
                      <div className="mt-0.5">
                        <RoleIcon role={player.role} className="h-3.5 w-3.5" showLabel />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                    <RankBadge rank={player.rank} />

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
