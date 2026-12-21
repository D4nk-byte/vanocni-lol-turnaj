"use client";

import { useRef } from "react";
import { Clock, Crown, Radio, Swords, Trophy } from "lucide-react";
import type { BracketFormat, Match, PublicTextsMap, Team } from "@/lib/types";
import {
  DEFAULT_PUBLIC_TEXTS,
  getRoundLabel,
  MATCH_STATUS_META,
} from "@/lib/constants";
import { TeamAvatar } from "./TeamAvatar";
import { EditableText } from "./EditableText";
import { BracketConnectors } from "./BracketConnectors";
import { ThreeStepsBracketView } from "./ThreeStepsBracketView";

interface BracketViewProps {
  matches: Match[];
  teams: Team[];
  bracketFormat?: BracketFormat;
  onSelectTeam: (team: Team) => void;
  texts?: PublicTextsMap;
  editable?: boolean;
  onChangeText?: (key: keyof PublicTextsMap, value: string) => void;
}

export function BracketView({
  matches,
  teams,
  bracketFormat,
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

  if (bracketFormat === "THREE_STEPS") {
    return (
      <ThreeStepsBracketView
        matches={matches}
        teams={teams}
        onSelectTeam={onSelectTeam}
      />
    );
  }

  const groupMatches = matches.filter((m) => m.bracket_group === "GROUP");
  const lowerMatches = matches.filter((m) => m.bracket_group === "LOWER");
  const finalMatches = matches.filter((m) => m.bracket_group === "FINAL");
  const upperMatches = matches.filter(
    (m) => !m.bracket_group || m.bracket_group === "UPPER"
  );

  // If Single Elimination (no LOWER matches), merge FINAL into the upper tree so it renders inline as the last column!
  const hasLower = lowerMatches.length > 0;
  const mainTreeMatches = hasLower
    ? upperMatches
    : [...upperMatches, ...finalMatches];

  // Determine overall tournament champion
  const candidateFinal =
    finalMatches.length === 1
      ? finalMatches[0]
      : (() => {
          const maxR = Math.max(...mainTreeMatches.map((m) => m.round), 0);
          const lastRound = mainTreeMatches.filter((m) => m.round === maxR);
          return lastRound.length === 1 ? lastRound[0] : null;
        })();

  const champion =
    candidateFinal?.status === "FINISHED" && candidateFinal.winner_id
      ? teamMap.get(candidateFinal.winner_id) ?? null
      : null;

  return (
    <div className="space-y-8">
      {/* Champion Banner */}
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

      {/* Group Stage (Round Robin) Standings + Matches */}
      {groupMatches.length > 0 && (
        <div className="space-y-5">
          <GroupStandingsTable
            matches={groupMatches}
            teams={teams}
            onSelectTeam={onSelectTeam}
            heading={texts.bracket_standings_heading}
            editable={editable}
            onChangeHeading={(v) =>
              onChangeText?.("bracket_standings_heading", v)
            }
          />
          <BracketTreeSection
            title={texts.bracket_group_matches_heading}
            titleKey="bracket_group_matches_heading"
            accent="text-sky-300"
            matches={groupMatches}
            teamMap={teamMap}
            onSelectTeam={onSelectTeam}
            scheduleHeading={texts.bracket_schedule_heading}
            editable={editable}
            onChangeText={onChangeText}
          />
        </div>
      )}

      {/* Upper Bracket (or Single Elimination Tree) */}
      {mainTreeMatches.length > 0 && (
        <BracketTreeSection
          title={hasLower ? texts.bracket_upper_heading : undefined}
          titleKey={hasLower ? "bracket_upper_heading" : undefined}
          accent="text-[#F0E6D2]"
          matches={mainTreeMatches}
          teamMap={teamMap}
          onSelectTeam={onSelectTeam}
          scheduleHeading={texts.bracket_schedule_heading}
          editable={editable}
          onChangeText={onChangeText}
        />
      )}

      {/* Lower Bracket (Double Elimination) */}
      {hasLower && (
        <BracketTreeSection
          title={texts.bracket_lower_heading}
          titleKey="bracket_lower_heading"
          accent="text-amber-300"
          matches={lowerMatches}
          teamMap={teamMap}
          onSelectTeam={onSelectTeam}
          scheduleHeading={texts.bracket_schedule_heading}
          editable={editable}
          onChangeText={onChangeText}
        />
      )}

      {/* Separate Grand Final Card when Double Elimination */}
      {hasLower && finalMatches.length > 0 && (
        <BracketTreeSection
          title={texts.bracket_grand_final_heading}
          titleKey="bracket_grand_final_heading"
          accent="text-[#C89B3C]"
          matches={finalMatches}
          teamMap={teamMap}
          onSelectTeam={onSelectTeam}
          scheduleHeading={texts.bracket_schedule_heading}
          editable={editable}
          onChangeText={onChangeText}
        />
      )}
    </div>
  );
}

function GroupStandingsTable({
  matches,
  teams,
  onSelectTeam,
  heading,
  editable,
  onChangeHeading,
}: {
  matches: Match[];
  teams: Team[];
  onSelectTeam: (team: Team) => void;
  heading: string;
  editable: boolean;
  onChangeHeading: (value: string) => void;
}) {
  const stats = new Map<
    number,
    { team: Team; played: number; wins: number; losses: number; scoreFor: number; scoreAgainst: number }
  >();

  // Only include teams participating in group matches (or all teams if none assigned yet)
  const participantIds = new Set<number>();
  for (const m of matches) {
    if (m.team1_id) participantIds.add(m.team1_id);
    if (m.team2_id) participantIds.add(m.team2_id);
  }

  for (const t of teams) {
    if (participantIds.size === 0 || participantIds.has(t.id)) {
      stats.set(t.id, {
        team: t,
        played: 0,
        wins: 0,
        losses: 0,
        scoreFor: 0,
        scoreAgainst: 0,
      });
    }
  }

  for (const m of matches) {
    if (m.status !== "FINISHED" || !m.team1_id || !m.team2_id) continue;
    const s1 = stats.get(m.team1_id);
    const s2 = stats.get(m.team2_id);
    if (s1) {
      s1.played++;
      s1.scoreFor += m.score1;
      s1.scoreAgainst += m.score2;
      if (m.winner_id === m.team1_id) s1.wins++;
      else if (m.winner_id === m.team2_id) s1.losses++;
    }
    if (s2) {
      s2.played++;
      s2.scoreFor += m.score2;
      s2.scoreAgainst += m.score1;
      if (m.winner_id === m.team2_id) s2.wins++;
      else if (m.winner_id === m.team1_id) s2.losses++;
    }
  }

  const rows = Array.from(stats.values()).sort(
    (a, b) =>
      b.wins - a.wins ||
      b.scoreFor - b.scoreAgainst - (a.scoreFor - a.scoreAgainst) ||
      a.team.name.localeCompare(b.team.name)
  );

  return (
    <div className="hextech-card overflow-hidden rounded-2xl border border-[#C89B3C]/35">
      <div className="flex items-center gap-2 border-b border-slate-800/80 px-5 py-3.5">
        <Trophy className="h-4 w-4 text-[#C89B3C]" />
        <h3 className="font-display text-sm font-bold tracking-wider text-[#F0E6D2] uppercase">
          <EditableText
            value={heading}
            editable={editable}
            onChange={onChangeHeading}
          />
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-800/80 bg-slate-950/60 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              <th className="px-4 py-2.5">#</th>
              <th className="px-4 py-2.5">Tým</th>
              <th className="px-4 py-2.5 text-center">Zápasy</th>
              <th className="px-4 py-2.5 text-center">Výhry</th>
              <th className="px-4 py-2.5 text-center">Prohry</th>
              <th className="px-4 py-2.5 text-center">Skóre</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rows.map((r, idx) => (
              <tr
                key={r.team.id}
                className="transition hover:bg-white/5"
              >
                <td className="px-4 py-2.5 font-bold text-[#C89B3C]">
                  {idx + 1}.
                </td>
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectTeam(r.team)}
                    className="flex items-center gap-2.5 text-left hover:text-white"
                  >
                    <TeamAvatar team={r.team} size="sm" />
                    <span className="font-semibold text-slate-100">
                      {r.team.name}
                    </span>
                    <span className="text-[11px] font-bold text-sky-300/80">
                      [{r.team.tag}]
                    </span>
                  </button>
                </td>
                <td className="px-4 py-2.5 text-center tabular-nums text-slate-300">
                  {r.played}
                </td>
                <td className="px-4 py-2.5 text-center font-bold tabular-nums text-emerald-300">
                  {r.wins}
                </td>
                <td className="px-4 py-2.5 text-center tabular-nums text-rose-300">
                  {r.losses}
                </td>
                <td className="px-4 py-2.5 text-center font-semibold tabular-nums text-slate-200">
                  {r.scoreFor} : {r.scoreAgainst}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function getSlotPlaceholder(
  match: Match,
  slot: 1 | 2,
  allMatches: Match[],
  isBye: boolean
): string {
  if (isBye) return "Volný los (BYE)";
  const winnerFeed = allMatches.find(
    (m) => m.next_match_id === match.id && m.next_match_slot === slot
  );
  if (winnerFeed) {
    return `Vítěz ${winnerFeed.round_name || `#${winnerFeed.id}`}`;
  }
  const loserFeed = allMatches.find(
    (m) => m.loser_next_match_id === match.id && m.loser_next_match_slot === slot
  );
  if (loserFeed) {
    return `Poražený ${loserFeed.round_name || `#${loserFeed.id}`}`;
  }
  return "TBD";
}

function BracketTreeSection({
  title,
  titleKey,
  accent,
  matches,
  teamMap,
  onSelectTeam,
  scheduleHeading,
  editable,
  onChangeText,
}: {
  title?: string;
  titleKey?: keyof PublicTextsMap;
  accent: string;
  matches: Match[];
  teamMap: Map<number, Team>;
  onSelectTeam: (team: Team) => void;
  scheduleHeading: string;
  editable: boolean;
  onChangeText?: (key: keyof PublicTextsMap, value: string) => void;
}) {
  const treeRef = useRef<HTMLDivElement | null>(null);
  const roundsMap = new Map<number, Match[]>();
  for (const m of matches) {
    const list = roundsMap.get(m.round) ?? [];
    list.push(m);
    roundsMap.set(m.round, list);
  }

  const sortedRounds = Array.from(roundsMap.keys()).sort((a, b) => a - b);
  const maxRound = sortedRounds[sortedRounds.length - 1] ?? 1;

  return (
    <div className="space-y-6">
      {title && (
        <h3
          className={`font-display text-base font-bold tracking-wider uppercase ${accent}`}
        >
          {titleKey ? (
            <EditableText
              value={title}
              editable={editable}
              onChange={(v) => onChangeText?.(titleKey, v)}
            />
          ) : (
            title
          )}
        </h3>
      )}

      {/* Visual Connected Bracket Diagram */}
      <div
        ref={treeRef}
        className="relative overflow-x-auto rounded-2xl border border-[#C89B3C]/25 bg-slate-950/35 p-4 sm:p-6"
      >
        <BracketConnectors containerRef={treeRef} matches={matches} />
        <div className="relative z-10 inline-flex min-w-full gap-10 lg:gap-14">
          {sortedRounds.map((round) => {
            const roundMatches = (roundsMap.get(round) ?? []).sort(
              (a, b) => a.position - b.position || a.id - b.id
            );
            const firstTime = roundMatches.find((m) => m.scheduled_time)?.scheduled_time;
            const roundHeader =
              roundMatches.length === 1 && roundMatches[0]?.round_name
                ? roundMatches[0].round_name
                : getRoundLabel(round, maxRound);

            return (
              <div
                key={round}
                className="flex min-w-[290px] flex-1 flex-col gap-4"
              >
                <div className="flex items-center justify-between rounded-xl border border-[#C89B3C]/30 bg-slate-900/80 px-4 py-2.5">
                  <span className="font-display text-sm font-bold tracking-wider text-[#F0E6D2] uppercase">
                    {roundHeader}
                  </span>
                  <span className="text-xs font-medium text-sky-300/85">
                    {firstTime ? `start ${firstTime}` : `${roundMatches.length} záp.`}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-around gap-5">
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
                    const isBye = Boolean(
                      isFinished && ((team1 && !team2) || (!team1 && team2))
                    );

                    return (
                      <div
                        key={match.id}
                        data-match-card={match.id}
                        className={`hextech-card relative overflow-hidden rounded-xl border transition ${
                          isLive
                            ? "border-rose-500/70 shadow-[0_0_24px_-6px_rgba(244,63,94,0.45)]"
                            : "border-[#C89B3C]/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-slate-700/60 bg-slate-950/65 px-3.5 py-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            {match.round_name && (
                              <span className="font-display font-bold tracking-wide text-[#F0E6D2]">
                                {match.round_name}
                              </span>
                            )}
                            <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-bold text-[#C89B3C]">
                              BO{match.best_of}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
                            >
                              {isLive && (
                                <Radio className="h-3 w-3 animate-pulse" />
                              )}
                              {statusMeta.label}
                            </span>
                          </div>

                          {match.scheduled_time && (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <Clock className="h-3 w-3" />
                              {match.scheduled_time}
                            </span>
                          )}
                        </div>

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
                            emptyLabel={getSlotPlaceholder(
                              match,
                              1,
                              matches,
                              isBye
                            )}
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
                            emptyLabel={getSlotPlaceholder(
                              match,
                              2,
                              matches,
                              isBye
                            )}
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

      {/* Compact Match Schedule List underneath */}
      <div className="hextech-card overflow-hidden rounded-2xl border border-[#C89B3C]/25">
        <div className="border-b border-slate-800/80 px-5 py-3 text-xs font-bold tracking-wider text-sky-300/90 uppercase">
          <EditableText
            value={scheduleHeading}
            editable={editable}
            onChange={(v) => onChangeText?.("bracket_schedule_heading", v)}
          />
        </div>
        <div className="divide-y divide-slate-800/70">
          {matches
            .slice()
            .sort((a, b) => a.round - b.round || a.position - b.position)
            .map((m) => {
              const t1 = m.team1_id ? teamMap.get(m.team1_id) ?? null : null;
              const t2 = m.team2_id ? teamMap.get(m.team2_id) ?? null : null;
              const sm = MATCH_STATUS_META[m.status];
              return (
                <div
                  key={`list-${m.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="min-w-[68px] font-bold text-[#F0E6D2]">
                      {m.round_name || `Kolo ${m.round}`}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-[#C89B3C]">
                      BO{m.best_of}
                    </span>
                    {m.scheduled_time && (
                      <span className="text-xs text-slate-400">
                        {m.scheduled_time}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-wrap items-center justify-center gap-2 text-center font-semibold">
                    <span
                      className={
                        m.winner_id && m.winner_id === m.team1_id
                          ? "text-[#F0E6D2]"
                          : "text-slate-200"
                      }
                    >
                      {t1 ? t1.name : getSlotPlaceholder(m, 1, matches, false)}
                    </span>
                    <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-extrabold tabular-nums text-sky-200">
                      {m.score1} : {m.score2}
                    </span>
                    <span
                      className={
                        m.winner_id && m.winner_id === m.team2_id
                          ? "text-[#F0E6D2]"
                          : "text-slate-200"
                      }
                    >
                      {t2 ? t2.name : getSlotPlaceholder(m, 2, matches, false)}
                    </span>
                  </div>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${sm.bgClass} ${sm.textClass} ${sm.borderClass}`}
                  >
                    {sm.label}
                  </span>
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
