"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Crown,
  ListOrdered,
  Plus,
  Save,
  Shuffle,
  Trash2,
  Wand2,
} from "lucide-react";
import type { Match, MatchStatus, Team } from "@/lib/types";
import { getRoundLabel, MATCH_STATUS_META } from "@/lib/constants";

interface MatchesManagerSectionProps {
  teams: Team[];
  matches: Match[];
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

export function MatchesManagerSection({
  teams,
  matches,
  onReload,
  showToast,
}: MatchesManagerSectionProps) {
  // Generator state
  const [drawMode, setDrawMode] = useState<"RANDOM" | "SEEDED">("RANDOM");
  const [bestOf, setBestOf] = useState(1);
  const [finalBestOf, setFinalBestOf] = useState(3);
  const [seedOrder, setSeedOrder] = useState<number[]>(teams.map((t) => t.id));
  const [generating, setGenerating] = useState(false);

  // Sync seedOrder when teams list changes
  useEffect(() => {
    setSeedOrder((prev) => {
      const currentIds = teams.map((t) => t.id);
      const kept = prev.filter((id) => currentIds.includes(id));
      const added = currentIds.filter((id) => !kept.includes(id));
      return [...kept, ...added];
    });
  }, [teams]);

  // Manual match creation state
  const [newMatch, setNewMatch] = useState({
    round: 1,
    round_name: "",
    best_of: 1,
    team1_id: "",
    team2_id: "",
    scheduled_time: "",
  });

  const teamMap = new Map<number, Team>(teams.map((t) => [t.id, t]));

  function moveSeed(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= seedOrder.length) return;
    const copy = [...seedOrder];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setSeedOrder(copy);
  }

  async function handleGenerateBracket() {
    if (teams.length < 2) {
      showToast("Pro vygenerování pavouka přidejte alespoň 2 týmy.", "error");
      return;
    }
    if (
      matches.length > 0 &&
      !window.confirm(
        "Vygenerováním nového pavouka přepíšete všechny stávající zápasy a výsledky. Pokračovat?"
      )
    ) {
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/matches/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: drawMode,
          teamIds: drawMode === "SEEDED" ? seedOrder : undefined,
          bestOf,
          finalBestOf,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Generování pavouka selhalo.", "error");
        return;
      }
      await onReload();
      showToast(
        drawMode === "RANDOM"
          ? "Single Elimination pavouk byl náhodně vylosován!"
          : "Single Elimination pavouk byl vygenerován podle ručního nasazení!"
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleCreateMatch(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        round: Number(newMatch.round),
        round_name: newMatch.round_name,
        best_of: Number(newMatch.best_of),
        team1_id: newMatch.team1_id ? Number(newMatch.team1_id) : null,
        team2_id: newMatch.team2_id ? Number(newMatch.team2_id) : null,
        scheduled_time: newMatch.scheduled_time,
      }),
    });
    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || "Nepodařilo se přidat zápas.", "error");
      return;
    }
    setNewMatch({
      round: 1,
      round_name: "",
      best_of: 1,
      team1_id: "",
      team2_id: "",
      scheduled_time: "",
    });
    await onReload();
    showToast("Nový zápas byl přidán.");
  }

  async function handleDeleteMatch(matchId: number) {
    if (!window.confirm("Opravdu smazat tento zápas?")) return;
    const res = await fetch(`/api/matches/${matchId}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Smazání zápasu selhalo.", "error");
      return;
    }
    await onReload();
    showToast("Zápas byl smazán.");
  }

  // Group matches by round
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
      {/* Auto Bracket Generator */}
      <div className="hextech-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F0E6D2]">
              <Wand2 className="h-5 w-5 text-[#C89B3C]" />
              Generátor Single Elimination pavouka
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Automaticky vytvoří pavouka ze všech přihlášených týmů (
              {teams.length}) a propojí postup vítězů do dalších kol.
            </p>
          </div>

          <div className="flex rounded-xl border border-slate-700 bg-slate-950/80 p-1">
            <button
              type="button"
              onClick={() => setDrawMode("RANDOM")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                drawMode === "RANDOM"
                  ? "bg-[#C89B3C] text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              Náhodný los
            </button>
            <button
              type="button"
              onClick={() => setDrawMode("SEEDED")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                drawMode === "SEEDED"
                  ? "bg-[#C89B3C] text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              Ruční nasazení
            </button>
          </div>
        </div>

        {/* Manual seeding order editor */}
        {drawMode === "SEEDED" && teams.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="mb-2.5 text-xs font-semibold tracking-wider text-sky-300/80 uppercase">
              Pořadí nasazení (1. nasazený vs poslední, 2. vs předposlední...)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {seedOrder.map((teamId, idx) => {
                const t = teamMap.get(teamId);
                if (!t) return null;
                return (
                  <div
                    key={teamId}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/75 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-5 w-5 items-center justify-center rounded bg-[#C89B3C]/20 font-bold text-[#C89B3C]">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-slate-100">
                        {t.name}
                      </span>
                      <span className="text-slate-400">[{t.tag}]</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSeed(idx, -1)}
                        className="rounded border border-slate-700 p-1 text-slate-300 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === seedOrder.length - 1}
                        onClick={() => moveSeed(idx, 1)}
                        className="rounded border border-slate-700 p-1 text-slate-300 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
                Formát kol
              </label>
              <select
                value={bestOf}
                onChange={(e) => setBestOf(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-white"
              >
                <option value={1}>BO1</option>
                <option value={3}>BO3</option>
                <option value={5}>BO5</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
                Formát finále
              </label>
              <select
                value={finalBestOf}
                onChange={(e) => setFinalBestOf(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-white"
              >
                <option value={1}>BO1</option>
                <option value={3}>BO3</option>
                <option value={5}>BO5</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={generating || teams.length < 2}
            onClick={handleGenerateBracket}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4" />
            <span>
              {generating ? "Generuji..." : "Vygenerovat pavouka"}
            </span>
          </button>
        </div>
      </div>

      {/* Manual Match Creation */}
      <form onSubmit={handleCreateMatch} className="hextech-card rounded-2xl p-6">
        <h2 className="font-display text-base font-bold text-[#F0E6D2]">
          Ručně přidat zápas
        </h2>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400 uppercase">
              Kolo (číslo)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={newMatch.round}
              onChange={(e) =>
                setNewMatch({ ...newMatch, round: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400 uppercase">
              Název kola
            </label>
            <input
              type="text"
              value={newMatch.round_name}
              onChange={(e) =>
                setNewMatch({ ...newMatch, round_name: e.target.value })
              }
              placeholder="např. Čtvrtfinále"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400 uppercase">
              Tým 1
            </label>
            <select
              value={newMatch.team1_id}
              onChange={(e) =>
                setNewMatch({ ...newMatch, team1_id: e.target.value })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="">-- TBD --</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.tag}] {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400 uppercase">
              Tým 2
            </label>
            <select
              value={newMatch.team2_id}
              onChange={(e) =>
                setNewMatch({ ...newMatch, team2_id: e.target.value })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="">-- TBD --</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.tag}] {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400 uppercase">
              Formát / Čas
            </label>
            <div className="flex gap-1.5">
              <select
                value={newMatch.best_of}
                onChange={(e) =>
                  setNewMatch({ ...newMatch, best_of: Number(e.target.value) })
                }
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
              >
                <option value={1}>BO1</option>
                <option value={3}>BO3</option>
                <option value={5}>BO5</option>
              </select>
              <input
                type="text"
                value={newMatch.scheduled_time}
                onChange={(e) =>
                  setNewMatch({ ...newMatch, scheduled_time: e.target.value })
                }
                placeholder="18:00"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-200 ring-1 ring-sky-400/50 transition hover:bg-sky-500/30"
            >
              <Plus className="h-4 w-4" />
              Přidat zápas
            </button>
          </div>
        </div>
      </form>

      {/* Matches List by Round */}
      {matches.length === 0 ? (
        <div className="hextech-card rounded-2xl p-10 text-center text-sm text-slate-400">
          Zatím nejsou vytvořeny žádné zápasy. Použijte generátor pavouka nebo
          přidejte zápas ručně.
        </div>
      ) : (
        <div className="space-y-6">
          {sortedRounds.map((round) => {
            const roundMatches = roundsMap.get(round) ?? [];
            const title =
              roundMatches[0]?.round_name || getRoundLabel(round, maxRound);

            return (
              <div key={round} className="space-y-3">
                <h3 className="font-display text-base font-bold tracking-wider text-[#F0E6D2] uppercase">
                  {title} (Kolo {round})
                </h3>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {roundMatches.map((match) => (
                    <MatchEditorCard
                      key={match.id}
                      match={match}
                      teams={teams}
                      onSaved={async () => {
                        await onReload();
                        showToast("Zápas byl uložen (vítěz automaticky posunut).");
                      }}
                      onError={(msg) => showToast(msg, "error")}
                      onDelete={() => handleDeleteMatch(match.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface MatchEditorCardProps {
  match: Match;
  teams: Team[];
  onSaved: () => Promise<void>;
  onError: (msg: string) => void;
  onDelete: () => void;
}

function MatchEditorCard({
  match,
  teams,
  onSaved,
  onError,
  onDelete,
}: MatchEditorCardProps) {
  const [team1Id, setTeam1Id] = useState<string>(
    match.team1_id ? String(match.team1_id) : ""
  );
  const [team2Id, setTeam2Id] = useState<string>(
    match.team2_id ? String(match.team2_id) : ""
  );
  const [score1, setScore1] = useState(match.score1);
  const [score2, setScore2] = useState(match.score2);
  const [status, setStatus] = useState<MatchStatus>(match.status);
  const [winnerId, setWinnerId] = useState<string>(
    match.winner_id ? String(match.winner_id) : ""
  );
  const [bestOf, setBestOf] = useState(match.best_of);
  const [scheduledTime, setScheduledTime] = useState(match.scheduled_time);
  const [saving, setSaving] = useState(false);

  // Sync local state when parent reloads (e.g. winner advanced into this match)
  useEffect(() => {
    setTeam1Id(match.team1_id ? String(match.team1_id) : "");
    setTeam2Id(match.team2_id ? String(match.team2_id) : "");
    setScore1(match.score1);
    setScore2(match.score2);
    setStatus(match.status);
    setWinnerId(match.winner_id ? String(match.winner_id) : "");
    setBestOf(match.best_of);
    setScheduledTime(match.scheduled_time);
  }, [match]);

  async function saveMatch(overrides?: {
    winner_id?: number | null;
    status?: MatchStatus;
    score1?: number;
    score2?: number;
  }) {
    setSaving(true);
    try {
      const payload = {
        team1_id: team1Id ? Number(team1Id) : null,
        team2_id: team2Id ? Number(team2Id) : null,
        score1: overrides?.score1 ?? score1,
        score2: overrides?.score2 ?? score2,
        status: overrides?.status ?? status,
        winner_id:
          overrides?.winner_id !== undefined
            ? overrides.winner_id
            : winnerId
            ? Number(winnerId)
            : null,
        best_of: bestOf,
        scheduled_time: scheduledTime,
      };

      const res = await fetch(`/api/matches/${match.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        onError(err.error || "Uložení zápasu selhalo.");
        return;
      }
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  const team1Obj = teams.find((t) => String(t.id) === team1Id);
  const team2Obj = teams.find((t) => String(t.id) === team2Id);
  const statusMeta = MATCH_STATUS_META[status];

  return (
    <div className="hextech-card rounded-2xl border border-[#C89B3C]/30 p-4">
      {/* Top row: status, BO, time, delete */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as MatchStatus)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold outline-none ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
          >
            <option value="SCHEDULED" className="bg-slate-900 text-slate-200">
              Plánováno
            </option>
            <option value="LIVE" className="bg-slate-900 text-rose-300">
              Probíhá
            </option>
            <option value="FINISHED" className="bg-slate-900 text-emerald-300">
              Dohráno
            </option>
          </select>

          <select
            value={bestOf}
            onChange={(e) => setBestOf(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-bold text-[#C89B3C]"
          >
            <option value={1}>BO1</option>
            <option value={3}>BO3</option>
            <option value={5}>BO5</option>
          </select>

          <input
            type="text"
            value={scheduledTime}
            onChange={(e) => setScheduledTime(e.target.value)}
            placeholder="Čas (18:00)"
            className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
          />
        </div>

        <button
          type="button"
          onClick={onDelete}
          className="rounded-lg border border-rose-500/35 p-1.5 text-rose-300 hover:bg-rose-500/20"
          title="Smazat zápas"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Team 1 row */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <select
            value={team1Id}
            onChange={(e) => setTeam1Id(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
          >
            <option value="">-- TBD --</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.tag}] {t.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={0}
            max={9}
            value={score1}
            onChange={(e) => setScore1(Math.max(0, Number(e.target.value)))}
            className="w-14 rounded-lg border border-slate-700 bg-slate-950 py-2 text-center text-sm font-bold text-white"
          />

          <button
            type="button"
            disabled={!team1Id || saving}
            onClick={() => {
              const idNum = Number(team1Id);
              const nextScore1 = Math.max(score1, Math.ceil(bestOf / 2));
              setWinnerId(team1Id);
              setStatus("FINISHED");
              setScore1(nextScore1);
              saveMatch({
                winner_id: idNum,
                status: "FINISHED",
                score1: nextScore1,
              });
            }}
            title="Označit jako vítěze a posunout v pavouku"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold transition disabled:opacity-30 ${
              winnerId === team1Id && team1Id !== ""
                ? "border-[#C89B3C] bg-[#C89B3C]/25 text-[#F0E6D2]"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:border-[#C89B3C]/60 hover:text-amber-200"
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            Vítěz
          </button>
        </div>

        {/* Team 2 row */}
        <div className="flex items-center gap-2">
          <select
            value={team2Id}
            onChange={(e) => setTeam2Id(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
          >
            <option value="">-- TBD --</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.tag}] {t.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={0}
            max={9}
            value={score2}
            onChange={(e) => setScore2(Math.max(0, Number(e.target.value)))}
            className="w-14 rounded-lg border border-slate-700 bg-slate-950 py-2 text-center text-sm font-bold text-white"
          />

          <button
            type="button"
            disabled={!team2Id || saving}
            onClick={() => {
              const idNum = Number(team2Id);
              const nextScore2 = Math.max(score2, Math.ceil(bestOf / 2));
              setWinnerId(team2Id);
              setStatus("FINISHED");
              setScore2(nextScore2);
              saveMatch({
                winner_id: idNum,
                status: "FINISHED",
                score2: nextScore2,
              });
            }}
            title="Označit jako vítěze a posunout v pavouku"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold transition disabled:opacity-30 ${
              winnerId === team2Id && team2Id !== ""
                ? "border-[#C89B3C] bg-[#C89B3C]/25 text-[#F0E6D2]"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:border-[#C89B3C]/60 hover:text-amber-200"
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            Vítěz
          </button>
        </div>
      </div>

      {/* Footer: winner indicator + save */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
        <div className="text-[11px] text-slate-400">
          {winnerId ? (
            <span className="text-amber-300">
              Postupuje:{" "}
              <strong>
                {winnerId === team1Id
                  ? team1Obj?.name
                  : winnerId === team2Id
                  ? team2Obj?.name
                  : ""}
              </strong>
            </span>
          ) : (
            <span>Vítěz zatím nevybrán</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {winnerId && (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setWinnerId("");
                saveMatch({ winner_id: null });
              }}
              className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              Zrušit vítěze
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => saveMatch()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C89B3C] px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Ukládám..." : "Uložit"}
          </button>
        </div>
      </div>
    </div>
  );
}
