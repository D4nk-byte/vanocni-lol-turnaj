"use client";

import { Clock, Crown, Radio, Swords } from "lucide-react";
import type { Match, PublicTextsMap, Team } from "@/lib/types";
import {
  DEFAULT_PUBLIC_TEXTS,
  getRoundLabel,
  MATCH_STATUS_META,
} from "@/lib/constants";
import { TeamAvatar } from "./TeamAvatar";
import { EditableText } from "./EditableText";

interface BracketViewProps {
  matches: Match[];
  teams: Team[];
  onSelectTeam: (team: Team) => void;
  texts?: PublicTextsMap;
  editable?: boolean;
  onChangeText?: (key: keyof PublicTextsMap, value: string) => void;
}

export function BracketView({
  matches,
  teams,
  onSelectTeam,
  texts = DEFAULT_PUBLIC_TEXTS,
  editable = false,
  onChangeText,
}: BracketViewProps) {
  const teamMap = new Map<number, Team>(teams.map((t) => [t.id, t]));

  if (matches.length === 0) {
    return (
      <div className="hextech-card rounded-2xl p-10 text-center">
        <Swords className="mx-auto mb-3 h-10 w-10 text-[#C89B3C]/70" />
        <h3 className="font-display text-lg font-bold text-[#F0E6D2]">
          <EditableText
            value={texts.bracket_empty_title}
            editable={editable}
            onChange={(v) => onChangeText?.("bracket_empty_title", v)}
          />
        </h3>
        <p className="mt-1.5 text-sm text-slate-400">
          <EditableText
            value={texts.bracket_empty_description}
            editable={editable}
            multiline
            onChange={(v) => onChangeText?.("bracket_empty_description", v)}
          />
        </p>
      </div>
    );
  }

  const roundsMap = new Map<number, Match[]>();
  for (const m of matches) {
    const list = roundsMap.get(m.round) ?? [];
    list.push(m);
    roundsMap.set(m.round, list);
  }

  const sortedRounds = Array.from(roundsMap.keys()).sort((a, b) => a - b);
  const maxRound = sortedRounds[sortedRounds.length - 1] ?? 1;

  // Determine champion if final round has a single finished match with a winner
  const finalMatches = roundsMap.get(maxRound) ?? [];
  const finalMatch = finalMatches.length === 1 ? finalMatches[0] : null;
  const champion =
    finalMatch?.status === "FINISHED" && finalMatch.winner_id
      ? teamMap.get(finalMatch.winner_id) ?? null
      : null;

  return (
    <div className="space-y-6">
      {champion && (
        <div className="hextech-card relative overflow-hidden rounded-2xl border border-[#C89B3C]/70 p-6 text-center">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amber-500/10 via-sky-400/10 to-amber-500/10" />
          <div className="relative flex flex-col items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/60 bg-[#C89B3C]/15 px-3.5 py-1 text-xs font-bold tracking-widest text-amber-200 uppercase">
              <Crown className="h-4 w-4 text-[#C89B3C]" />
              <EditableText
                value={texts.champion_badge}
                editable={editable}
                onChange={(v) => onChangeText?.("champion_badge", v)}
              />
            </div>
            <button
              type="button"
              onClick={() => onSelectTeam(champion)}
              className="group flex items-center gap-4 rounded-xl px-4 py-2 transition hover:bg-white/5"
            >
              <TeamAvatar team={champion} size="lg" />
              <div className="text-left">
                <div className="text-xs font-bold tracking-widest text-sky-300 uppercase">
                  [{champion.tag}]
                </div>
                <div className="font-display hextech-gold-text text-2xl font-extrabold sm:text-3xl">
                  {champion.name}
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Horizontal scrollable bracket */}
      <div className="overflow-x-auto pb-4">
        <div className="inline-flex min-w-full gap-6 lg:gap-10">
          {sortedRounds.map((round) => {
            const roundMatches = (roundsMap.get(round) ?? []).sort(
              (a, b) => a.position - b.position || a.id - b.id
            );
            const roundLabel =
              roundMatches[0]?.round_name || getRoundLabel(round, maxRound);

            return (
              <div
                key={round}
                className="flex min-w-[290px] flex-1 flex-col gap-4"
              >
                {/* Round column header */}
                <div className="flex items-center justify-between rounded-xl border border-[#C89B3C]/30 bg-slate-900/75 px-4 py-2.5">
                  <span className="font-display text-sm font-bold tracking-wider text-[#F0E6D2] uppercase">
                    {roundLabel}
                  </span>
                  <span className="text-xs font-medium text-sky-300/80">
                    {roundMatches.length}{" "}
                    {roundMatches.length === 1
                      ? "zápas"
                      : roundMatches.length <= 4
                      ? "zápasy"
                      : "zápasů"}
                  </span>
                </div>

                {/* Matches in this round */}
                <div className="flex flex-1 flex-col justify-around gap-4">
                  {roundMatches.map((match) => {
                    const team1 = match.team1_id
                      ? teamMap.get(match.team1_id) ?? null
                      : null;
                    const team2 = match.team2_id
                      ? teamMap.get(match.team2_id) ?? null
                      : null;
                    const statusMeta = MATCH_STATUS_META[match.status];
                    const isLive = match.status === "LIVE";
                    const isFinished = match.status === "FINISHED";
                    const isBye =
                      isFinished &&
                      ((team1 && !team2) || (!team1 && team2));

                    return (
                      <div
                        key={match.id}
                        className={`hextech-card relative overflow-hidden rounded-xl border transition ${
                          isLive
                            ? "border-rose-500/70 shadow-[0_0_24px_-6px_rgba(244,63,94,0.45)]"
                            : "border-[#C89B3C]/30"
                        }`}
                      >
                        {/* Match meta header */}
                        <div className="flex items-center justify-between border-b border-slate-700/60 bg-slate-950/55 px-3.5 py-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
                            >
                              {isLive && (
                                <Radio className="h-3 w-3 animate-pulse" />
                              )}
                              {statusMeta.label}
                            </span>
                            <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-bold text-[#C89B3C]">
                              BO{match.best_of}
                            </span>
                          </div>

                          {match.scheduled_time && (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <Clock className="h-3 w-3" />
                              {match.scheduled_time}
                            </span>
                          )}
                        </div>

                        {/* Team rows */}
                        <div className="divide-y divide-slate-800/80">
                          <TeamSlotRow
                            team={team1}
                            score={match.score1}
                            isWinner={
                              match.winner_id !== null &&
                              match.winner_id === match.team1_id
                            }
                            isLoser={
                              isFinished &&
                              match.winner_id !== null &&
                              match.team1_id !== null &&
                              match.winner_id !== match.team1_id
                            }
                            emptyLabel={isBye ? "Volný los (BYE)" : "TBD"}
                            onSelectTeam={onSelectTeam}
                          />
                          <TeamSlotRow
                            team={team2}
                            score={match.score2}
                            isWinner={
                              match.winner_id !== null &&
                              match.winner_id === match.team2_id
                            }
                            isLoser={
                              isFinished &&
                              match.winner_id !== null &&
                              match.team2_id !== null &&
                              match.winner_id !== match.team2_id
                            }
                            emptyLabel={isBye ? "Volný los (BYE)" : "TBD"}
                            onSelectTeam={onSelectTeam}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface TeamSlotRowProps {
  team: Team | null;
  score: number;
  isWinner: boolean;
  isLoser: boolean;
  emptyLabel: string;
  onSelectTeam: (team: Team) => void;
}

function TeamSlotRow({
  team,
  score,
  isWinner,
  isLoser,
  emptyLabel,
  onSelectTeam,
}: TeamSlotRowProps) {
  return (
    <div
      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition ${
        isWinner
          ? "bg-gradient-to-r from-[#C89B3C]/20 via-[#C89B3C]/10 to-transparent"
          : isLoser
          ? "opacity-55"
          : ""
      }`}
    >
      {team ? (
        <button
          type="button"
          onClick={() => onSelectTeam(team)}
          className="group flex min-w-0 flex-1 items-center gap-2.5 text-left"
          title={`Zobrazit soupisku týmu ${team.name}`}
        >
          <TeamAvatar team={team} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-slate-100 transition group-hover:text-[#F0E6D2]">
                {team.name}
              </span>
              {isWinner && (
                <Crown className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" />
              )}
            </div>
            <span className="text-[11px] font-bold tracking-wider text-sky-300/75 uppercase">
              [{team.tag}]
            </span>
          </div>
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2.5 py-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/50 text-[10px] text-slate-500">
            ?
          </div>
          <span className="truncate text-sm italic text-slate-500">
            {emptyLabel}
          </span>
        </div>
      )}

      <div
        className={`flex h-8 min-w-[2rem] items-center justify-center rounded-lg border px-2 text-sm font-extrabold tabular-nums ${
          isWinner
            ? "border-[#C89B3C]/70 bg-[#C89B3C]/20 text-[#F0E6D2]"
            : "border-slate-700/70 bg-slate-900/80 text-slate-300"
        }`}
      >
        {team ? score : "-"}
      </div>
    </div>
  );
}
