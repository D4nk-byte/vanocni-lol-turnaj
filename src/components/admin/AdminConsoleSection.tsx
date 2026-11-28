"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Play, Terminal, Trash2 } from "lucide-react";

interface LogEntry {
  id: number;
  level: "cmd" | "info" | "success" | "error";
  text: string;
}

interface AdminConsoleSectionProps {
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

const TEMPLATES: { label: string; snippet: string }[] = [
  {
    label: "+ Celý tým (ručně)",
    snippet: `team add "Název Týmu" [TAG] #38BDF8
  TOP: Hrac1 #EUNE | Diamond | peak:Master
  JUNGLE: Hrac2 #EUNE | Emerald | peak:Diamond
  MID: Hrac3 #EUNE | Platinum
  ADC: Hrac4 #EUNE | Gold | flex:Platinum
  SUPPORT: Hrac5 #EUNE | Silver`,
  },
  {
    label: "+ Celý tým (auto OP.GG)",
    snippet: `team add "Název Týmu" [TAG] --opgg
  TOP: Hrac1 #EUNE
  JUNGLE: Hrac2 #EUNE
  MID: Hrac3 #EUNE
  ADC: Hrac4 #EUNE
  SUPPORT: Hrac5 #EUNE`,
  },
  {
    label: "+ Hráč",
    snippet: `player add TAG TOP "Nick #EUNE" Diamond peak:Master`,
  },
  {
    label: "OP.GG sync týmu",
    snippet: `opgg sync all`,
  },
  {
    label: "Elo nastavení",
    snippet: `elo set offrole 25
elo set max 28
elo set ratio 60
elo set flex 100
elo set peakyears 2`,
  },
  {
    label: "Skóre zápasu",
    snippet: `match list`,
  },
  {
    label: "Help",
    snippet: `help`,
  },
];

export function AdminConsoleSection({
  onReload,
  showToast,
}: AdminConsoleSectionProps) {
  const [command, setCommand] = useState("");
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 1,
      level: "info",
      text: "Admin Konzole připravena. Napište 'help' nebo klikněte na šablonu výše. Podporuje i víceřádkové příkazy (Ctrl+Enter pro odeslání).",
    },
  ]);
  const nextIdRef = useRef(2);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  function appendLogs(entries: Omit<LogEntry, "id">[]) {
    setLogs((prev) => [
      ...prev,
      ...entries.map((e) => ({ ...e, id: nextIdRef.current++ })),
    ]);
  }

  async function executeCommand(raw?: string) {
    const text = (raw ?? command).trim();
    if (!text || running) return;

    appendLogs([{ level: "cmd", text }]);
    setRunning(true);
    try {
      const res = await fetch("/api/admin/console", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: text }),
      });
      const json = await res.json();
      const lines = Array.isArray(json?.lines) ? json.lines : [];
      if (lines.length > 0) {
        appendLogs(lines);
      }
      if (res.ok) {
        if (!raw) setCommand("");
        await onReload();
      } else {
        showToast("Příkaz skončil chybou.", "error");
      }
    } catch {
      appendLogs([
        { level: "error", text: "Chyba spojení se serverem při spuštění příkazu." },
      ]);
    } finally {
      setRunning(false);
    }
  }

  function insertTemplate(snippet: string) {
    setCommand(snippet);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }

  return (
    <div className="space-y-4">
      <div className="hextech-card rounded-2xl border border-[#C89B3C]/35 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F0E6D2]">
              <Terminal className="h-5 w-5 text-[#C89B3C]" />
              <span>Admin Konzole</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
              Ovládejte celý turnaj příkazy — přidejte celý tým najednou i se všemi hráči a ranky, synchronizujte OP.GG, upravte Elo limity, zápasy, sponzory i streamery.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setLogs([
                {
                  id: nextIdRef.current++,
                  level: "info",
                  text: "Log vymazán. Napište 'help' pro seznam příkazů.",
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Vymazat log
          </button>
        </div>

        {/* Quick Template Buttons */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Šablony:
          </span>
          {TEMPLATES.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => insertTemplate(t.snippet)}
              className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-sky-200 transition hover:border-[#C89B3C]/60 hover:text-white"
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Console Output Terminal */}
        <div className="mt-4 h-80 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/95 p-4 font-mono text-xs leading-relaxed">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className={`whitespace-pre-wrap ${
                entry.level === "cmd"
                  ? "mt-2 border-l-2 border-[#C89B3C] pl-2 font-bold text-amber-200"
                  : entry.level === "success"
                  ? "text-emerald-300"
                  : entry.level === "error"
                  ? "text-rose-400"
                  : "text-slate-300"
              }`}
            >
              {entry.level === "cmd" ? `> ${entry.text}` : entry.text}
            </div>
          ))}
          <div ref={logEndRef} />
        </div>

        {/* Multi-line Command Input */}
        <div className="mt-3 space-y-2.5">
          <textarea
            ref={textareaRef}
            rows={6}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                void executeCommand();
              }
            }}
            placeholder={`Napište příkaz nebo vložte celý tým (Ctrl+Enter pro spuštění)...\nPříklad:\nteam add "Freljord Kings" [FK] --opgg\n  TOP: JoJisek #TOP\n  JUNGLE: Flenma #EUNE`}
            className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/95 p-3.5 font-mono text-xs leading-relaxed text-slate-100 placeholder-slate-500 outline-none focus:border-[#C89B3C]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              Tip: Stiskněte <kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-200">Ctrl + Enter</kbd> pro okamžité spuštění.
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={running}
                onClick={() => executeCommand("status")}
                className="rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-sky-400/50 hover:text-white disabled:opacity-50"
              >
                Status
              </button>
              <button
                type="button"
                disabled={running || !command.trim()}
                onClick={() => executeCommand()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2 text-xs font-extrabold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-50"
              >
                {running ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>{running ? "Provádím..." : "Spustit příkaz"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
