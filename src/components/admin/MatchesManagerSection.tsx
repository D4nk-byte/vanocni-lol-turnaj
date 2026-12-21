"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Crown,
  Link2,
  ListOrdered,
  Plus,
  Save,
  Shuffle,
  Trash2,
  Unlink,
  Wand2,
  X,
} from "lucide-react";
import type {
  BracketFormat,
  BracketGroup,
  Match,
  MatchStatus,
  Team,
} from "@/lib/types";
import { getRoundLabel, MATCH_STATUS_META } from "@/lib/constants";
import { BracketConnectors } from "../BracketConnectors";

interface MatchesManagerSectionProps {
  teams: Team[];
  matches: Match[];
  currentFormat: BracketFormat;
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

const FORMAT_OPTIONS: { value: BracketFormat; label: string; desc: string }[] = [
  {
    value: "THREE_STEPS",
    label: "3 Steps (8 týmů / 21 zápasů)",
    desc: "01 Rozřazení (2 kola) → 02 Skupina A & B (2 výhry postup) → 03 Top 4 Semifinále & Finále.",
  },
  {
    value: "VANOCNI_PLAYOFF",
    label: "Vánoční Play-off (8 týmů)",
    desc: "P1, P2, P3, P4, Finále (BO3) + zápasy o 3., 5. a 7. místo.",
  },
  {
    value: "SINGLE_ELIMINATION",
    label: "Single Elimination",
    desc: "Klasický vyřazovací pavouk – prohra znamená konec.",
  },
  {
    value: "DOUBLE_ELIMINATION",
    label: "Double Elimination",
    desc: "Horní + Dolní pavouk + Grand Finále (poražený padá dolů).",
  },
  {
    value: "ROUND_ROBIN",
    label: "Skupina (Každý s každým)",
    desc: "Každý s každým + automatická tabulka pořadí.",
  },
];

const GROUP_LABELS: Record<BracketGroup, string> = {
  UPPER: "Hlavní / Horní pavouk",
  LOWER: "Dolní pavouk (Lower Bracket)",
  FINAL: "Grand Finále",
  GROUP: "Skupinová fáze",
};

interface LinkingState {
  sourceMatchId: number;
  type: "WINNER" | "LOSER";
}

export function MatchesManagerSection({
  teams,
  matches,
  currentFormat,
  onReload,
  showToast,
}: MatchesManagerSectionProps) {
  const [format, setFormat] = useState<BracketFormat>(
    currentFormat === "CUSTOM" ? "VANOCNI_PLAYOFF" : currentFormat
  );
  const [templateSize, setTemplateSize] = useState<number>(8);
  const [drawMode, setDrawMode] = useState<"RANDOM" | "SEEDED">("RANDOM");
  const [bestOf, setBestOf] = useState(1);
  const [finalBestOf, setFinalBestOf] = useState(3);
  const [seedOrder, setSeedOrder] = useState<number[]>(teams.map((t) => t.id));
  const [generating, setGenerating] = useState(false);

  // Interactive click-to-connect state!
  const [linking, setLinking] = useState<LinkingState | null>(null);

  useEffect(() => {
    setSeedOrder((prev) => {
      const currentIds = teams.map((t) => t.id);
      const kept = prev.filter((id) => currentIds.includes(id));
      const added = currentIds.filter((id) => !kept.includes(id));
      return [...kept, ...added];
    });
  }, [teams]);

  const teamMap = new Map<number, Team>(teams.map((t) => [t.id, t]));

  function moveSeed(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= seedOrder.length) return;
    const copy = [...seedOrder];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setSeedOrder(copy);
  }

  async function handleGenerateBracket(overrideSize?: number) {
    const chosenSize = overrideSize ?? templateSize;
    if (format === "ROUND_ROBIN" && teams.length < 2) {
      showToast("Pro skupinu Každý s každým jsou potřeba alespoň 2 týmy.", "error");
      return;
    }
    if (
      matches.length > 0 &&
      !window.confirm(
        "Vygenerováním nového pavouka přepíšete stávající zápasy. Pokračovat?"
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
          format,
          mode: drawMode,
          teamIds: drawMode === "SEEDED" ? seedOrder : undefined,
          bestOf,
          finalBestOf,
          bracketSize: format === "ROUND_ROBIN" ? undefined : chosenSize,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Generování pavouka selhalo.", "error");
        return;
      }
      setLinking(null);
      await onReload();
      showToast(
        format === "ROUND_ROBIN"
          ? "Skupinová fáze vygenerována!"
          : `Vizuální pavouk pro ${chosenSize} týmů byl vygenerován!`
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleQuickAddMatch(
    group: BracketGroup,
    round: number,
    roundName?: string
  ) {
    const res = await fetch("/api/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bracket_group: group,
        round,
        round_name: roundName || "",
        best_of: bestOf,
        team1_id: null,
        team2_id: null,
      }),
    });
    if (!res.ok) {
      showToast("Nepodařilo se přidat zápas.", "error");
      return;
    }
    await onReload();
    showToast(`Přidán nový zápas do ${round}. kola.`);
  }

  async function handleCompleteLink(targetMatchId: number, slot: 1 | 2) {
    if (!linking) return;
    if (linking.sourceMatchId === targetMatchId) {
      showToast("Zápas nelze propojit sám se sebou.", "error");
      return;
    }

    const body =
      linking.type === "WINNER"
        ? { next_match_id: targetMatchId, next_match_slot: slot }
        : { loser_next_match_id: targetMatchId, loser_next_match_slot: slot };

    const res = await fetch(`/api/matches/${linking.sourceMatchId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      showToast("Propojení zápasů selhalo.", "error");
      return;
    }
    setLinking(null);
    await onReload();
    showToast(
      linking.type === "WINNER"
        ? `Vítěz zápasu #${linking.sourceMatchId} nyní postupuje do #${targetMatchId} (Tým ${slot})!`
        : `Poražený zápasu #${linking.sourceMatchId} nyní padá do #${targetMatchId} (Tým ${slot})!`
    );
  }

  async function handleDisconnectLink(
    matchId: number,
    type: "WINNER" | "LOSER"
  ) {
    const body =
      type === "WINNER"
        ? { next_match_id: null, next_match_slot: null }
        : { loser_next_match_id: null, loser_next_match_slot: null };
    const res = await fetch(`/api/matches/${matchId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      showToast("Odpojení selhalo.", "error");
      return;
    }
    await onReload();
    showToast("Propojení bylo zrušeno.");
  }

  async function handleDeleteMatch(matchId: number) {
    if (!window.confirm(`Opravdu smazat zápas #${matchId}?`)) return;
    const res = await fetch(`/api/matches/${matchId}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Smazání zápasu selhalo.", "error");
      return;
    }
    if (linking?.sourceMatchId === matchId) setLinking(null);
    await onReload();
    showToast(`Zápas #${matchId} byl smazán.`);
  }

  // Organize visual bracket sections
  const lowerMatches = matches.filter((m) => m.bracket_group === "LOWER");
  const groupMatches = matches.filter((m) => m.bracket_group === "GROUP");
  const finalMatches = matches.filter((m) => m.bracket_group === "FINAL");
  const upperMatches = matches.filter(
    (m) => !m.bracket_group || m.bracket_group === "UPPER"
  );

  // For Single Elimination (no LOWER), merge FINAL into main tree so the SVG lines connect straight into Final!
  const hasLower = lowerMatches.length > 0;
  const mainTreeMatches = hasLower
    ? upperMatches
    : [...upperMatches, ...finalMatches];

  return (
    <div className="space-y-6">
      {/* Generator & Format Card */}
      <div className="hextech-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F0E6D2]">
              <Wand2 className="h-5 w-5 text-[#C89B3C]" />
              Vizuální editor a formát pavouka
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Vyberte šablonu (v základu <strong>8 týmů</strong>), přidávejte
              libovolné zápasy přímo do sloupců pavouka a kliknutím na{" "}
              <strong>Propojit →</strong> určete, kdo proti komu postoupí.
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

        {/* Format Selector Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {FORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                setFormat(opt.value);
                if (opt.value === "THREE_STEPS") {
                  setBestOf(1);
                  setFinalBestOf(1);
                }
              }}
              className={`rounded-xl border p-3.5 text-left transition ${
                format === opt.value
                  ? "border-[#C89B3C] bg-[#C89B3C]/15"
                  : "border-slate-800 bg-slate-950/60 hover:border-slate-600"
              }`}
            >
              <div className="text-sm font-bold text-[#F0E6D2]">{opt.label}</div>
              <p className="mt-1 text-xs text-slate-400">{opt.desc}</p>
            </button>
          ))}
        </div>

        {/* Manual seeding order editor */}
        {drawMode === "SEEDED" && teams.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="mb-2.5 text-xs font-semibold tracking-wider text-sky-300/80 uppercase">
              Pořadí nasazení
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
            {format !== "ROUND_ROBIN" &&
              format !== "VANOCNI_PLAYOFF" &&
              format !== "THREE_STEPS" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
                  Velikost pavouka
                </label>
                <select
                  value={templateSize}
                  onChange={(e) => setTemplateSize(Number(e.target.value))}
                  className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs font-semibold text-white"
                >
                  <option value={4}>4 týmy (Semifinále → Finále)</option>
                  <option value={8}>8 týmů (Čtvrtfinále → Finále)</option>
                  <option value={16}>16 týmů (Osmifinále → Finále)</option>
                </select>
              </div>
            )}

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
                <option value={2}>BO2</option>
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
                <option value={7}>BO7</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerateBracket()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4" />
            <span>
              {generating
                ? "Generuji..."
                : format === "ROUND_ROBIN"
                ? "Vygenerovat skupinu"
                : `Vygenerovat pavouka (${templateSize} týmů)`}
            </span>
          </button>
        </div>
      </div>

      {/* Active Click-to-Connect Banner */}
      {linking && (
        <div className="sticky top-3 z-40 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-sky-400 bg-sky-950/95 px-5 py-3.5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-sky-100">
            <Link2 className="h-5 w-5 animate-pulse text-sky-300" />
            <span>
              Propojujete{" "}
              <strong className="text-[#F0E6D2]">
                {linking.type === "WINNER" ? "VÍTĚZE" : "PORAŽENÉHO"} zápasu #
                {linking.sourceMatchId}
              </strong>{" "}
              – klikněte u libovolného jiného zápasu na tlačítko{" "}
              <strong className="text-emerald-300">Sem jako Tým 1</strong> nebo{" "}
              <strong className="text-emerald-300">Sem jako Tým 2</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLinking(null)}
            className="inline-flex items-center gap-1 rounded-xl border border-sky-400/50 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
            Zrušit propojování
          </button>
        </div>
      )}

      {/* Visual Interactive Bracket Canvas */}
      {matches.length === 0 ? (
        <div className="hextech-card rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-300">
            Pavouk je zatím prázdný. Kliknutím níže vytvoříte základní{" "}
            <strong>pavouk pro 8 týmů (4 → 2 → 1)</strong>, který si pak můžete
            libovolně upravovat a rozšiřovat.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => handleGenerateBracket(8)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow"
            >
              <Wand2 className="h-4 w-4" />
              Vytvořit základní pavouk pro 8 týmů
            </button>
            <button
              type="button"
              onClick={() => handleQuickAddMatch("UPPER", 1, "1. kolo")}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/15 px-4 py-2.5 text-sm font-semibold text-sky-200"
            >
              <Plus className="h-4 w-4" />
              Přidat první zápas ručně
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {groupMatches.length > 0 && (
            <VisualAdminBracketTree
              title={
                currentFormat === "THREE_STEPS"
                  ? "01 Rozřazení (1. a 2. kolo – Los & Bilance)"
                  : GROUP_LABELS.GROUP
              }
              group="GROUP"
              matches={groupMatches}
              allMatches={matches}
              teams={teams}
              linking={linking}
              onStartLink={(id, type) => setLinking({ sourceMatchId: id, type })}
              onCompleteLink={handleCompleteLink}
              onDisconnectLink={handleDisconnectLink}
              onQuickAdd={handleQuickAddMatch}
              onSaved={async () => {
                await onReload();
                showToast("Zápas uložen.");
              }}
              onError={(msg) => showToast(msg, "error")}
              onDelete={handleDeleteMatch}
            />
          )}

          {mainTreeMatches.length > 0 && (
            <VisualAdminBracketTree
              title={
                currentFormat === "THREE_STEPS"
                  ? "02 Play-off – Skupina A (3.–5. kolo)"
                  : hasLower
                  ? GROUP_LABELS.UPPER
                  : "Vizuální pavouk turnaje (přidávejte a propojujte zápasy)"
              }
              group="UPPER"
              matches={mainTreeMatches}
              allMatches={matches}
              teams={teams}
              linking={linking}
              onStartLink={(id, type) => setLinking({ sourceMatchId: id, type })}
              onCompleteLink={handleCompleteLink}
              onDisconnectLink={handleDisconnectLink}
              onQuickAdd={handleQuickAddMatch}
              onSaved={async () => {
                await onReload();
                showToast("Zápas uložen (vítěz automaticky posunut).");
              }}
              onError={(msg) => showToast(msg, "error")}
              onDelete={handleDeleteMatch}
            />
          )}

          {hasLower && (
            <VisualAdminBracketTree
              title={
                currentFormat === "THREE_STEPS"
                  ? "02 Play-off – Skupina B (3.–5. kolo)"
                  : GROUP_LABELS.LOWER
              }
              group="LOWER"
              matches={lowerMatches}
              allMatches={matches}
              teams={teams}
              linking={linking}
              onStartLink={(id, type) => setLinking({ sourceMatchId: id, type })}
              onCompleteLink={handleCompleteLink}
              onDisconnectLink={handleDisconnectLink}
              onQuickAdd={handleQuickAddMatch}
              onSaved={async () => {
                await onReload();
                showToast("Zápas v dolním pavouku uložen.");
              }}
              onError={(msg) => showToast(msg, "error")}
              onDelete={handleDeleteMatch}
            />
          )}

          {hasLower && finalMatches.length > 0 && (
            <VisualAdminBracketTree
              title={
                currentFormat === "THREE_STEPS"
                  ? "03 Top 4 – Semifinále a Finále (6.–7. kolo)"
                  : GROUP_LABELS.FINAL
              }
              group="FINAL"
              matches={finalMatches}
              allMatches={matches}
              teams={teams}
              linking={linking}
              onStartLink={(id, type) => setLinking({ sourceMatchId: id, type })}
              onCompleteLink={handleCompleteLink}
              onDisconnectLink={handleDisconnectLink}
              onQuickAdd={handleQuickAddMatch}
              onSaved={async () => {
                await onReload();
                showToast("Grand Finále uloženo.");
              }}
              onError={(msg) => showToast(msg, "error")}
              onDelete={handleDeleteMatch}
            />
          )}
        </div>
      )}
    </div>
  );
}

interface VisualAdminBracketTreeProps {
  title: string;
  group: BracketGroup;
  matches: Match[];
  allMatches: Match[];
  teams: Team[];
  linking: LinkingState | null;
  onStartLink: (matchId: number, type: "WINNER" | "LOSER") => void;
  onCompleteLink: (targetMatchId: number, slot: 1 | 2) => Promise<void>;
  onDisconnectLink: (matchId: number, type: "WINNER" | "LOSER") => Promise<void>;
  onQuickAdd: (group: BracketGroup, round: number, roundName?: string) => Promise<void>;
  onSaved: () => Promise<void>;
  onError: (msg: string) => void;
  onDelete: (id: number) => void;
}

function VisualAdminBracketTree({
  title,
  group,
  matches,
  allMatches,
  teams,
  linking,
  onStartLink,
  onCompleteLink,
  onDisconnectLink,
  onQuickAdd,
  onSaved,
  onError,
  onDelete,
}: VisualAdminBracketTreeProps) {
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold tracking-wider text-[#F0E6D2] uppercase">
          {title}
        </h3>
        <span className="text-xs text-slate-400">
          Modré/zlaté čáry ukazují postup vítězů mezi zápasy
        </span>
      </div>

      <div
        ref={treeRef}
        className="relative overflow-x-auto rounded-2xl border border-[#C89B3C]/25 bg-slate-950/45 p-5"
      >
        <BracketConnectors containerRef={treeRef} matches={matches} />

        <div className="relative z-10 inline-flex min-w-full items-stretch gap-12">
          {sortedRounds.map((round) => {
            const roundMatches = (roundsMap.get(round) ?? []).sort(
              (a, b) => a.position - b.position || a.id - b.id
            );
            const roundTitle =
              roundMatches[0]?.round_name || getRoundLabel(round, maxRound);

            return (
              <div
                key={round}
                className="flex w-[320px] shrink-0 flex-col gap-4"
              >
                {/* Round column header */}
                <div className="flex items-center justify-between rounded-xl border border-[#C89B3C]/35 bg-slate-900/90 px-3.5 py-2">
                  <span className="font-display text-xs font-bold tracking-wider text-[#F0E6D2] uppercase">
                    {roundTitle}
                  </span>
                  <span className="text-[11px] text-sky-300/80">
                    Kolo {round}
                  </span>
                </div>

                {/* Matches spaced vertically like a real tournament bracket */}
                <div className="flex flex-1 flex-col justify-around gap-5">
                  {roundMatches.map((match) => (
                    <VisualMatchCard
                      key={match.id}
                      match={match}
                      allMatches={allMatches}
                      teams={teams}
                      linking={linking}
                      onStartLink={onStartLink}
                      onCompleteLink={onCompleteLink}
                      onDisconnectLink={onDisconnectLink}
                      onSaved={onSaved}
                      onError={onError}
                      onDelete={() => onDelete(match.id)}
                    />
                  ))}
                </div>

                {/* Add match directly into this round */}
                <button
                  type="button"
                  onClick={() => onQuickAdd(group, round, roundTitle)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-700 bg-slate-900/40 py-2 text-xs font-semibold text-slate-300 transition hover:border-[#C89B3C] hover:text-[#F0E6D2]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Přidat zápas do kola {round}
                </button>
              </div>
            );
          })}

          {/* Add new round column button */}
          <div className="flex w-[190px] shrink-0 flex-col justify-center">
            <button
              type="button"
              onClick={() =>
                onQuickAdd(group, maxRound + 1, `${maxRound + 1}. kolo`)
              }
              className="flex h-40 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-700/80 bg-slate-900/35 p-4 text-center text-xs font-semibold text-slate-300 transition hover:border-[#C89B3C] hover:bg-[#C89B3C]/10 hover:text-[#F0E6D2]"
            >
              <Plus className="h-6 w-6 text-[#C89B3C]" />
              <span>Přidat nové kolo (Kolo {maxRound + 1})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface VisualMatchCardProps {
  match: Match;
  allMatches: Match[];
  teams: Team[];
  linking: LinkingState | null;
  onStartLink: (matchId: number, type: "WINNER" | "LOSER") => void;
  onCompleteLink: (targetMatchId: number, slot: 1 | 2) => Promise<void>;
  onDisconnectLink: (matchId: number, type: "WINNER" | "LOSER") => Promise<void>;
  onSaved: () => Promise<void>;
  onError: (msg: string) => void;
  onDelete: () => void;
}

function VisualMatchCard({
  match,
  teams,
  linking,
  onStartLink,
  onCompleteLink,
  onDisconnectLink,
  onSaved,
  onError,
  onDelete,
}: VisualMatchCardProps) {
  const [team1Id, setTeam1Id] = useState(match.team1_id ? String(match.team1_id) : "");
  const [team2Id, setTeam2Id] = useState(match.team2_id ? String(match.team2_id) : "");
  const [score1, setScore1] = useState(match.score1);
  const [score2, setScore2] = useState(match.score2);
  const [status, setStatus] = useState<MatchStatus>(match.status);
  const [winnerId, setWinnerId] = useState(
    match.winner_id ? String(match.winner_id) : ""
  );
  const [bestOf, setBestOf] = useState(match.best_of);
  const [scheduledTime, setScheduledTime] = useState(match.scheduled_time);
  const [roundName, setRoundName] = useState(match.round_name);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTeam1Id(match.team1_id ? String(match.team1_id) : "");
    setTeam2Id(match.team2_id ? String(match.team2_id) : "");
    setScore1(match.score1);
    setScore2(match.score2);
    setStatus(match.status);
    setWinnerId(match.winner_id ? String(match.winner_id) : "");
    setBestOf(match.best_of);
    setScheduledTime(match.scheduled_time);
    setRoundName(match.round_name);
  }, [match]);

  async function saveMatch(overrides?: {
    winner_id?: number | null;
    status?: MatchStatus;
    score1?: number;
    score2?: number;
  }) {
    setSaving(true);
    try {
      const res = await fetch(`/api/matches/${match.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          round_name: roundName,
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
        }),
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

  const isLinkingSource = linking?.sourceMatchId === match.id;
  const isLinkTarget = linking !== null && linking.sourceMatchId !== match.id;
  const statusMeta = MATCH_STATUS_META[status];

  return (
    <div
      data-match-card={match.id}
      className={`hextech-card relative rounded-xl border p-3 transition ${
        isLinkingSource
          ? "border-sky-400 ring-2 ring-sky-400/60"
          : isLinkTarget
          ? "border-emerald-400/70 shadow-[0_0_20px_-6px_rgba(16,185,129,0.5)]"
          : "border-[#C89B3C]/35"
      }`}
    >
      {/* Top Meta Bar */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-1.5">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
            #{match.id}
          </span>
          <input
            type="text"
            value={roundName}
            onChange={(e) => setRoundName(e.target.value)}
            placeholder="P1 / Finále"
            className="w-20 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[11px] font-bold text-[#F0E6D2]"
            title="Název zápasu (např. P1, P3, O 5. místo, Finále)"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as MatchStatus)}
            className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold outline-none ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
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
            className="rounded border border-slate-700 bg-slate-950 px-1 py-0.5 text-[11px] font-bold text-[#C89B3C]"
          >
            <option value={1}>BO1</option>
            <option value={2}>BO2</option>
            <option value={3}>BO3</option>
            <option value={5}>BO5</option>
            <option value={7}>BO7</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          <input
            type="text"
            value={scheduledTime}
            onChange={(e) => setScheduledTime(e.target.value)}
            placeholder="18:00"
            className="w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[11px] text-slate-200"
          />
          <button
            type="button"
            onClick={onDelete}
            className="rounded border border-rose-500/35 p-1 text-rose-300 hover:bg-rose-500/20"
            title="Smazat zápas"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Click-to-Connect Target Buttons */}
      {isLinkTarget && (
        <div className="mb-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onCompleteLink(match.id, 1)}
            className="rounded-lg bg-emerald-500/20 px-2 py-1.5 text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-400/60 transition hover:bg-emerald-500 hover:text-slate-950"
          >
            Sem jako Tým 1
          </button>
          <button
            type="button"
            onClick={() => onCompleteLink(match.id, 2)}
            className="rounded-lg bg-emerald-500/20 px-2 py-1.5 text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-400/60 transition hover:bg-emerald-500 hover:text-slate-950"
          >
            Sem jako Tým 2
          </button>
        </div>
      )}

      {/* Team 1 Row */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <select
            value={team1Id}
            onChange={(e) => setTeam1Id(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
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
            className="w-10 rounded-lg border border-slate-700 bg-slate-950 py-1 text-center text-xs font-bold text-white"
          />

          <button
            type="button"
            disabled={!team1Id || saving}
            onClick={() => {
              const idNum = Number(team1Id);
              const s1 = Math.max(score1, Math.ceil(bestOf / 2));
              setWinnerId(team1Id);
              setStatus("FINISHED");
              setScore1(s1);
              saveMatch({ winner_id: idNum, status: "FINISHED", score1: s1 });
            }}
            title="Označit Tým 1 jako vítěze"
            className={`rounded-lg border p-1.5 transition disabled:opacity-30 ${
              winnerId === team1Id && team1Id !== ""
                ? "border-[#C89B3C] bg-[#C89B3C]/25 text-[#F0E6D2]"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-amber-300"
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Team 2 Row */}
        <div className="flex items-center gap-1.5">
          <select
            value={team2Id}
            onChange={(e) => setTeam2Id(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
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
            className="w-10 rounded-lg border border-slate-700 bg-slate-950 py-1 text-center text-xs font-bold text-white"
          />

          <button
            type="button"
            disabled={!team2Id || saving}
            onClick={() => {
              const idNum = Number(team2Id);
              const s2 = Math.max(score2, Math.ceil(bestOf / 2));
              setWinnerId(team2Id);
              setStatus("FINISHED");
              setScore2(s2);
              saveMatch({ winner_id: idNum, status: "FINISHED", score2: s2 });
            }}
            title="Označit Tým 2 jako vítěze"
            className={`rounded-lg border p-1.5 transition disabled:opacity-30 ${
              winnerId === team2Id && team2Id !== ""
                ? "border-[#C89B3C] bg-[#C89B3C]/25 text-[#F0E6D2]"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-amber-300"
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Footer: Visual Connections + Save */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800 pt-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onStartLink(match.id, "WINNER")}
            className="inline-flex items-center gap-1 rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-1 font-semibold text-sky-200 hover:bg-sky-500/25"
            title="Kliknutím vyberte zápas, kam postoupí vítěz"
          >
            <Link2 className="h-3 w-3" />
            {match.next_match_id
              ? `Vítěz → #${match.next_match_id}`
              : "Propojit →"}
          </button>

          {match.next_match_id && (
            <button
              type="button"
              onClick={() => onDisconnectLink(match.id, "WINNER")}
              className="rounded border border-slate-700 p-1 text-slate-400 hover:text-rose-300"
              title="Zrušit propojení vítěze"
            >
              <Unlink className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onStartLink(match.id, "LOSER")}
            className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/25"
            title="Kliknutím vyberte zápas, kam padne poražený (např. o 3. nebo 5. místo)"
          >
            <Link2 className="h-3 w-3" />
            {match.loser_next_match_id
              ? `Poraž. → #${match.loser_next_match_id}`
              : "Poraž. →"}
          </button>

          {match.loser_next_match_id && (
            <button
              type="button"
              onClick={() => onDisconnectLink(match.id, "LOSER")}
              className="rounded border border-slate-700 p-1 text-slate-400 hover:text-rose-300"
              title="Zrušit propojení poraženého"
            >
              <Unlink className="h-3 w-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => saveMatch()}
          className="inline-flex items-center gap-1 rounded-lg bg-[#C89B3C] px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:brightness-110 disabled:opacity-50"
        >
          <Save className="h-3 w-3" />
          {saving ? "..." : "Uložit"}
        </button>
      </div>
    </div>
  );
}
