"use client";

import { Crown, Radio, Trophy } from "lucide-react";
import type { Match, Team } from "@/lib/types";
import { TeamAvatar } from "./TeamAvatar";

interface ThreeStepsBracketViewProps {
  matches: Match[];
  teams: Team[];
  onSelectTeam: (team: Team) => void;
}

function getMatchWinner(
  m: Match | undefined,
  teamMap: Map<number, Team>
): Team | null {
  if (!m || m.status !== "FINISHED" || !m.winner_id) return null;
  return teamMap.get(m.winner_id) ?? null;
}

function getMatchLoser(
  m: Match | undefined,
  teamMap: Map<number, Team>
): Team | null {
  if (!m || m.status !== "FINISHED" || !m.winner_id) return null;
  const loserId = m.winner_id === m.team1_id ? m.team2_id : m.team1_id;
  return loserId ? teamMap.get(loserId) ?? null : null;
}

export function ThreeStepsBracketView({
  matches,
  teams,
  onSelectTeam,
}: ThreeStepsBracketViewProps) {
  const teamMap = new Map<number, Team>(teams.map((t) => [t.id, t]));

  const findMatch = (
    group: Match["bracket_group"],
    round: number,
    position: number
  ) =>
    matches.find(
      (m) =>
        m.bracket_group === group &&
        m.round === round &&
        m.position === position
    );

  // 01 ROZŘAZENÍ
  const los1 = findMatch("GROUP", 1, 0);
  const los3 = findMatch("GROUP", 1, 1);
  const los2 = findMatch("GROUP", 1, 2);
  const los4 = findMatch("GROUP", 1, 3);

  const pod1Win = findMatch("GROUP", 2, 0);
  const pod1Lose = findMatch("GROUP", 2, 1);
  const pod2Win = findMatch("GROUP", 2, 2);
  const pod2Lose = findMatch("GROUP", 2, 3);

  // 02 PLAY-OFF — SKUPINA A
  const a1 = findMatch("UPPER", 3, 0);
  const a2 = findMatch("UPPER", 3, 1);
  const aSeed1 = findMatch("UPPER", 4, 0);
  const aElim = findMatch("UPPER", 4, 1);
  const aDecider = findMatch("UPPER", 5, 0);

  // 02 PLAY-OFF — SKUPINA B
  const b1 = findMatch("LOWER", 3, 0);
  const b2 = findMatch("LOWER", 3, 1);
  const bSeed1 = findMatch("LOWER", 4, 0);
  const bElim = findMatch("LOWER", 4, 1);
  const bDecider = findMatch("LOWER", 5, 0);

  // 03 TOP 4
  const sf1 = findMatch("FINAL", 6, 0);
  const sf2 = findMatch("FINAL", 6, 1);
  const finalMatch = findMatch("FINAL", 7, 0);

  // Advancers & Placements
  const advA1 = getMatchWinner(aSeed1, teamMap);
  const advA2 = getMatchWinner(aDecider, teamMap);
  const advB1 = getMatchWinner(bSeed1, teamMap);
  const advB2 = getMatchWinner(bDecider, teamMap);

  const champion = getMatchWinner(finalMatch, teamMap);
  const runnerUp = getMatchLoser(finalMatch, teamMap);
  const thirdFourth = [
    getMatchLoser(sf1, teamMap),
    getMatchLoser(sf2, teamMap),
  ];
  const fifthSixth = [
    getMatchLoser(aDecider, teamMap),
    getMatchLoser(bDecider, teamMap),
  ];
  const seventhEighth = [
    getMatchLoser(aElim, teamMap),
    getMatchLoser(bElim, teamMap),
  ];

  const mainBo = los1?.best_of ?? 1;

  return (
    <div className="space-y-6">
      {/* Top 3 STEPS Header Bar */}
      <div className="hextech-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#C89B3C]/45 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="rounded-lg bg-gradient-to-r from-[#F0C75E] to-[#C89B3C] px-4 py-1.5 font-display text-sm font-black tracking-widest text-slate-950 uppercase shadow-[0_0_20px_-5px_rgba(240,199,94,0.75)]">
            3 STEPS
          </span>
          <span className="font-display text-sm font-bold tracking-wider text-[#F0E6D2] uppercase sm:text-base">
            League of Legends <span className="mx-1.5 text-slate-500">/</span>{" "}
            Turnajový pavouk
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-[#F0C75E] uppercase">
          <span>8 týmů</span>
          <span className="text-slate-600">/</span>
          <span>{matches.length} zápasů</span>
          <span className="text-slate-600">/</span>
          <span>BO{mainBo}</span>
        </div>
      </div>

      {/* Main Horizontal Scrollable Bracket Canvas */}
      <div className="hextech-card overflow-x-auto rounded-2xl border border-slate-700/70 p-4 sm:p-6">
        <div className="min-w-[1180px] space-y-6">
          {/* UPPER HALF: 01 ROZŘAZENÍ (left) + 02 PLAY-OFF (right) */}
          <div className="grid grid-cols-12 gap-5">
            {/* 01 ROZŘAZENÍ */}
            <div className="col-span-4 flex flex-col">
              <div className="rounded-md bg-gradient-to-r from-sky-400 to-cyan-300 px-3 py-1.5 text-center text-xs font-black tracking-widest text-slate-950 uppercase">
                01 &nbsp; ROZŘAZENÍ
              </div>
              <div className="mt-2 grid grid-cols-2 gap-4 text-center text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                <span>1. KOLO &nbsp; LOS</span>
                <span>2. KOLO &nbsp; BILANCE</span>
              </div>

              <div className="mt-3 flex flex-1 flex-col justify-between gap-5">
                {/* POD 1: LOS 1 / LOS 3 */}
                <div className="rounded-xl border border-slate-800/90 bg-slate-950/45 p-3">
                  <div className="mb-2.5 rounded bg-slate-800/80 py-1 text-center text-[10px] font-bold tracking-widest text-sky-200/80 uppercase">
                    LOS 1 &nbsp;/&nbsp; LOS 3
                  </div>
                  <div className="grid grid-cols-2 items-center gap-4">
                    <div className="space-y-3">
                      <CompactMatchBox
                        match={los1}
                        title="LOS 1"
                        titleAccent="text-sky-300"
                        placeholder1="Tým 1"
                        placeholder2="Tým 2"
                        teamMap={teamMap}
                        onSelectTeam={onSelectTeam}
                      />
                      <CompactMatchBox
                        match={los3}
                        title="LOS 3"
                        titleAccent="text-sky-300"
                        placeholder1="Tým 3"
                        placeholder2="Tým 4"
                        teamMap={teamMap}
                        onSelectTeam={onSelectTeam}
                      />
                    </div>
                    <div className="space-y-3">
                      <CompactMatchBox
                        match={pod1Win}
                        title="1-0  VÍTĚZOVÉ"
                        titleAccent="text-emerald-300"
                        placeholder1="Vítěz losu 1"
                        placeholder2="Vítěz losu 3"
                        teamMap={teamMap}
                        onSelectTeam={onSelectTeam}
                      />
                      <CompactMatchBox
                        match={pod1Lose}
                        title="0-1  PORAŽENÍ"
                        titleAccent="text-rose-300"
                        placeholder1="Poražený z losu 1"
                        placeholder2="Poražený z losu 3"
                        teamMap={teamMap}
                        onSelectTeam={onSelectTeam}
                      />
                    </div>
                  </div>
                </div>

                {/* POD 2: LOS 2 / LOS 4 */}
                <div className="rounded-xl border border-slate-800/90 bg-slate-950/45 p-3">
                  <div className="mb-2.5 rounded bg-slate-800/80 py-1 text-center text-[10px] font-bold tracking-widest text-sky-200/80 uppercase">
                    LOS 2 &nbsp;/&nbsp; LOS 4
                  </div>
                  <div className="grid grid-cols-2 items-center gap-4">
                    <div className="space-y-3">
                      <CompactMatchBox
                        match={los2}
                        title="LOS 2"
                        titleAccent="text-sky-300"
                        placeholder1="Tým 5"
                        placeholder2="Tým 6"
                        teamMap={teamMap}
                        onSelectTeam={onSelectTeam}
                      />
                      <CompactMatchBox
                        match={los4}
                        title="LOS 4"
                        titleAccent="text-sky-300"
                        placeholder1="Tým 7"
                        placeholder2="Tým 8"
                        teamMap={teamMap}
                        onSelectTeam={onSelectTeam}
                      />
                    </div>
                    <div className="space-y-3">
                      <CompactMatchBox
                        match={pod2Win}
                        title="1-0  VÍTĚZOVÉ"
                        titleAccent="text-emerald-300"
                        placeholder1="Vítěz losu 2"
                        placeholder2="Vítěz losu 4"
                        teamMap={teamMap}
                        onSelectTeam={onSelectTeam}
                      />
                      <CompactMatchBox
                        match={pod2Lose}
                        title="0-1  PORAŽENÍ"
                        titleAccent="text-rose-300"
                        placeholder1="Poražený z losu 2"
                        placeholder2="Poražený z losu 4"
                        teamMap={teamMap}
                        onSelectTeam={onSelectTeam}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 02 PLAY-OFF / DVĚ VÝHRY ZNAMENAJÍ POSTUP */}
            <div className="col-span-8 flex flex-col">
              <div className="rounded-md bg-gradient-to-r from-emerald-400 to-teal-300 px-3 py-1.5 text-center text-xs font-black tracking-widest text-slate-950 uppercase">
                02 &nbsp; PLAY-OFF &nbsp;/&nbsp; DVĚ VÝHRY ZNAMENAJÍ POSTUP
              </div>
              <div className="mt-2 grid grid-cols-4 gap-3 text-center text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                <span>3. KOLO &nbsp; NASAZENÍ</span>
                <span>4. KOLO &nbsp; BOJ O POSTUP</span>
                <span>5. KOLO &nbsp; ROZHODNUTÍ</span>
                <span>POSTUPUJÍCÍ</span>
              </div>

              <div className="mt-3 flex flex-1 flex-col justify-between gap-5">
                {/* SKUPINA A */}
                <GroupPlayoffBlock
                  groupLabel="SKUPINA A"
                  headerClass="bg-sky-900/70 text-sky-200 border-sky-500/35"
                  m1={a1}
                  m1Title="A I   2-0 vs. 0-2"
                  m2={a2}
                  m2Title="A II   1-1 vs. 1-1"
                  seed1Match={aSeed1}
                  elimMatch={aElim}
                  deciderMatch={aDecider}
                  seed1Code="A1  /  2-0"
                  seed2Code="A2  /  2-1"
                  adv1={advA1}
                  adv2={advA2}
                  groupLetter="A"
                  teamMap={teamMap}
                  onSelectTeam={onSelectTeam}
                />

                {/* SKUPINA B */}
                <GroupPlayoffBlock
                  groupLabel="SKUPINA B"
                  headerClass="bg-purple-900/65 text-purple-200 border-purple-500/35"
                  m1={b1}
                  m1Title="B I   2-0 vs. 0-2"
                  m2={b2}
                  m2Title="B II   1-1 vs. 1-1"
                  seed1Match={bSeed1}
                  elimMatch={bElim}
                  deciderMatch={bDecider}
                  seed1Code="B1  /  2-0"
                  seed2Code="B2  /  2-1"
                  adv1={advB1}
                  adv2={advB2}
                  groupLetter="B"
                  teamMap={teamMap}
                  onSelectTeam={onSelectTeam}
                />
              </div>
            </div>
          </div>

          {/* BOTTOM SECTION: 03 TOP 4 / SEMIFINÁLE A FINÁLE */}
          <div>
            <div className="rounded-md bg-gradient-to-r from-[#F0C75E] via-amber-400 to-[#C89B3C] px-3 py-1.5 text-center text-xs font-black tracking-widest text-slate-950 uppercase">
              03 &nbsp; TOP 4 &nbsp;/&nbsp; SEMIFINÁLE A FINÁLE
            </div>

            <div className="mt-4 grid grid-cols-6 items-center gap-4">
              {/* Semifinále 1 & 2 */}
              <div className="space-y-3">
                <CompactMatchBox
                  match={sf1}
                  title="SEMIFINÁLE 1"
                  titleAccent="text-sky-300"
                  placeholder1="A1"
                  placeholder2="B2"
                  teamMap={teamMap}
                  onSelectTeam={onSelectTeam}
                />
                <CompactMatchBox
                  match={sf2}
                  title="SEMIFINÁLE 2"
                  titleAccent="text-sky-300"
                  placeholder1="B1"
                  placeholder2="A2"
                  teamMap={teamMap}
                  onSelectTeam={onSelectTeam}
                />
              </div>

              {/* Finále */}
              <div>
                <CompactMatchBox
                  match={finalMatch}
                  title="FINÁLE"
                  titleAccent="text-[#F0C75E]"
                  placeholder1="Vítěz semifinále 1"
                  placeholder2="Vítěz semifinále 2"
                  teamMap={teamMap}
                  onSelectTeam={onSelectTeam}
                  highlightGold
                />
              </div>

              {/* Šampion */}
              <div className="overflow-hidden rounded-xl border border-[#F0C75E]/70 bg-gradient-to-b from-[#C89B3C]/25 to-slate-950/90 shadow-[0_0_24px_-8px_rgba(240,199,94,0.65)]">
                <div className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#F0C75E] to-[#C89B3C] px-3 py-1.5 text-[11px] font-black tracking-widest text-slate-950 uppercase">
                  <Crown className="h-3.5 w-3.5" />
                  ŠAMPION
                </div>
                <div className="px-3 py-3 text-center">
                  {champion ? (
                    <button
                      type="button"
                      onClick={() => onSelectTeam(champion)}
                      className="inline-flex items-center justify-center gap-2 text-xs font-extrabold text-[#F7DC88] transition hover:text-white"
                    >
                      <TeamAvatar team={champion} size="sm" />
                      <span className="truncate">{champion.name}</span>
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-amber-200/75">
                      Čeká na vítěze
                    </span>
                  )}
                </div>
              </div>

              {/* 2. MÍSTO */}
              <PlacementBox
                title="2. MÍSTO"
                teams={[runnerUp]}
                onSelectTeam={onSelectTeam}
              />

              {/* 3.–4. MÍSTO */}
              <PlacementBox
                title="3.–4. MÍSTO"
                teams={thirdFourth}
                onSelectTeam={onSelectTeam}
              />

              {/* 5.–6. & 7.–8. MÍSTO */}
              <div className="space-y-3">
                <PlacementBox
                  title="5.–6. MÍSTO"
                  teams={fifthSixth}
                  onSelectTeam={onSelectTeam}
                />
                <PlacementBox
                  title="7.–8. MÍSTO"
                  teams={seventhEighth}
                  onSelectTeam={onSelectTeam}
                />
              </div>
            </div>
          </div>

          {/* Footer Legend */}
          <div className="rounded-lg border border-slate-800/90 bg-slate-950/70 px-4 py-2 text-center text-xs text-slate-400">
            <Trophy className="mr-1.5 inline-block h-3.5 w-3.5 text-[#C89B3C]" />
            Ve skupinách postupují týmy se dvěma výhrami. Druhá prohra znamená
            vyřazení. Semifinále se hrají křížem.
          </div>
        </div>
      </div>
    </div>
  );
}

function GroupPlayoffBlock({
  groupLabel,
  headerClass,
  m1,
  m1Title,
  m2,
  m2Title,
  seed1Match,
  elimMatch,
  deciderMatch,
  seed1Code,
  seed2Code,
  adv1,
  adv2,
  groupLetter,
  teamMap,
  onSelectTeam,
}: {
  groupLabel: string;
  headerClass: string;
  m1?: Match;
  m1Title: string;
  m2?: Match;
  m2Title: string;
  seed1Match?: Match;
  elimMatch?: Match;
  deciderMatch?: Match;
  seed1Code: string;
  seed2Code: string;
  adv1: Team | null;
  adv2: Team | null;
  groupLetter: "A" | "B";
  teamMap: Map<number, Team>;
  onSelectTeam: (team: Team) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/45 p-3">
      <div
        className={`mb-2.5 rounded border py-1 text-center text-[10px] font-black tracking-widest uppercase ${headerClass}`}
      >
        {groupLabel}
      </div>

      <div className="grid grid-cols-4 items-center gap-3">
        {/* 3. KOLO NASAZENÍ */}
        <div className="space-y-3">
          <CompactMatchBox
            match={m1}
            title={m1Title}
            titleAccent="text-sky-300"
            placeholder1="Tým s bilancí 2-0"
            placeholder2="Tým s bilancí 0-2"
            teamMap={teamMap}
            onSelectTeam={onSelectTeam}
          />
          <CompactMatchBox
            match={m2}
            title={m2Title}
            titleAccent="text-sky-300"
            placeholder1="Výhra a prohra"
            placeholder2="Prohra a výhra"
            teamMap={teamMap}
            onSelectTeam={onSelectTeam}
          />
        </div>

        {/* 4. KOLO BOJ O POSTUP */}
        <div className="space-y-3">
          <CompactMatchBox
            match={seed1Match}
            title="O PRVNÍ SEED"
            titleAccent="text-emerald-300"
            placeholder1={`Vítěz ${groupLetter} I`}
            placeholder2={`Vítěz ${groupLetter} II`}
            teamMap={teamMap}
            onSelectTeam={onSelectTeam}
          />
          <CompactMatchBox
            match={elimMatch}
            title="O PŘEŽITÍ"
            titleAccent="text-rose-300"
            placeholder1={`Poražený z ${groupLetter} I`}
            placeholder2={`Poražený z ${groupLetter} II`}
            teamMap={teamMap}
            onSelectTeam={onSelectTeam}
          />
        </div>

        {/* 5. KOLO ROZHODNUTÍ */}
        <div className="flex h-full flex-col justify-between gap-2">
          <div className="flex items-center gap-1.5 pt-2">
            <div className="h-px flex-1 bg-emerald-400/60" />
            <span className="whitespace-nowrap text-[10px] font-bold text-emerald-300">
              Vítěz do semifinále
            </span>
            <div className="h-px flex-1 bg-emerald-400/60" />
          </div>

          <CompactMatchBox
            match={deciderMatch}
            title="O DRUHÉ MÍSTO"
            titleAccent="text-amber-300"
            placeholder1="Poražený z boje o 1. seed"
            placeholder2="Vítěz boje o přežití"
            teamMap={teamMap}
            onSelectTeam={onSelectTeam}
          />

          <div className="pb-1 text-center text-[10px] font-bold text-rose-400/90">
            Poražený končí
          </div>
        </div>

        {/* POSTUPUJÍCÍ */}
        <div className="flex h-full flex-col justify-between gap-3 py-1">
          <AdvancerBox
            code={seed1Code}
            team={adv1}
            placeholder="Vítěz boje o 1. seed"
            accent="emerald"
            onSelectTeam={onSelectTeam}
          />
          <AdvancerBox
            code={seed2Code}
            team={adv2}
            placeholder="Vítěz boje o 2. místo"
            accent="amber"
            onSelectTeam={onSelectTeam}
          />
        </div>
      </div>
    </div>
  );
}

function CompactMatchBox({
  match,
  title,
  titleAccent,
  placeholder1,
  placeholder2,
  teamMap,
  onSelectTeam,
  highlightGold = false,
}: {
  match?: Match;
  title: string;
  titleAccent: string;
  placeholder1: string;
  placeholder2: string;
  teamMap: Map<number, Team>;
  onSelectTeam: (team: Team) => void;
  highlightGold?: boolean;
}) {
  const team1 = match?.team1_id ? teamMap.get(match.team1_id) ?? null : null;
  const team2 = match?.team2_id ? teamMap.get(match.team2_id) ?? null : null;
  const isLive = match?.status === "LIVE";
  const isFinished = match?.status === "FINISHED";

  const renderRow = (
    team: Team | null,
    placeholder: string,
    score: number,
    isWinner: boolean,
    isLoser: boolean
  ) => {
    const content = (
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs transition ${
          isWinner
            ? "bg-emerald-500/15 font-bold text-white"
            : isLoser
            ? "text-slate-500"
            : "text-slate-200"
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {team ? (
            <>
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: team.color }}
              />
              <span className="truncate">{team.name}</span>
            </>
          ) : (
            <span className="truncate italic text-slate-400/80">
              {placeholder}
            </span>
          )}
        </div>
        {(isLive || isFinished) && (
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
              isWinner
                ? "bg-emerald-500/25 text-emerald-200"
                : "bg-slate-800/80 text-slate-400"
            }`}
          >
            {score}
          </span>
        )}
      </div>
    );

    if (team) {
      return (
        <button
          type="button"
          onClick={() => onSelectTeam(team)}
          className="block w-full text-left hover:bg-white/5"
        >
          {content}
        </button>
      );
    }
    return content;
  };

  return (
    <div
      className={`overflow-hidden rounded-lg border bg-slate-900/85 ${
        isLive
          ? "border-rose-500/80 shadow-[0_0_16px_-4px_rgba(244,63,94,0.65)]"
          : highlightGold
          ? "border-[#C89B3C]/65"
          : "border-slate-700/80"
      }`}
    >
      <div className="flex items-center justify-between gap-1.5 border-b border-slate-800 bg-slate-800/75 px-2.5 py-1">
        <span
          className={`truncate text-[10px] font-extrabold tracking-wider uppercase ${titleAccent}`}
        >
          {title}
        </span>
        {isLive && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-bold text-rose-200 uppercase">
            <Radio className="h-2.5 w-2.5 animate-pulse" />
            LIVE
          </span>
        )}
      </div>
      <div className="divide-y divide-slate-800/90">
        {renderRow(
          team1,
          placeholder1,
          match?.score1 ?? 0,
          Boolean(isFinished && match?.winner_id === match?.team1_id),
          Boolean(isFinished && match?.winner_id && match?.winner_id !== match?.team1_id)
        )}
        {renderRow(
          team2,
          placeholder2,
          match?.score2 ?? 0,
          Boolean(isFinished && match?.winner_id === match?.team2_id),
          Boolean(isFinished && match?.winner_id && match?.winner_id !== match?.team2_id)
        )}
      </div>
    </div>
  );
}

function AdvancerBox({
  code,
  team,
  placeholder,
  accent,
  onSelectTeam,
}: {
  code: string;
  team: Team | null;
  placeholder: string;
  accent: "emerald" | "amber";
  onSelectTeam: (team: Team) => void;
}) {
  const borderClass =
    accent === "emerald"
      ? "border-emerald-500/50 bg-emerald-950/35"
      : "border-amber-400/50 bg-amber-950/30";
  const headerClass =
    accent === "emerald"
      ? "bg-emerald-500/20 text-emerald-200"
      : "bg-amber-500/20 text-amber-200";

  return (
    <div className={`overflow-hidden rounded-lg border ${borderClass}`}>
      <div
        className={`px-2.5 py-1 text-center text-[10px] font-black tracking-widest uppercase ${headerClass}`}
      >
        {code}
      </div>
      <div className="px-2.5 py-2 text-center text-xs">
        {team ? (
          <button
            type="button"
            onClick={() => onSelectTeam(team)}
            className="inline-flex max-w-full items-center gap-1.5 font-bold text-white hover:underline"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: team.color }}
            />
            <span className="truncate">{team.name}</span>
          </button>
        ) : (
          <span className="italic text-slate-400">{placeholder}</span>
        )}
      </div>
    </div>
  );
}

function PlacementBox({
  title,
  teams,
  onSelectTeam,
}: {
  title: string;
  teams: (Team | null)[];
  onSelectTeam: (team: Team) => void;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-700/80 bg-slate-900/80">
      <div className="border-b border-slate-800 bg-slate-800/75 px-2.5 py-1 text-center text-[10px] font-extrabold tracking-widest text-slate-300 uppercase">
        {title}
      </div>
      <div className="divide-y divide-slate-800/80">
        {teams.map((t, idx) => (
          <div key={idx} className="px-2.5 py-1.5 text-center text-xs">
            {t ? (
              <button
                type="button"
                onClick={() => onSelectTeam(t)}
                className="inline-flex max-w-full items-center gap-1.5 font-semibold text-slate-100 hover:text-white hover:underline"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: t.color }}
                />
                <span className="truncate">{t.name}</span>
              </button>
            ) : (
              <span className="text-slate-500">-</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
