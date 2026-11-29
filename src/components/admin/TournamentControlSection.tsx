"use client";

import { useEffect, useState } from "react";
import {
  Database,
  Download,
  Lock,
  Radio,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  TournamentData,
  TournamentMode,
  TournamentSettings,
} from "@/lib/types";

interface TournamentControlSectionProps {
  settings: TournamentSettings;
  teamsCount: number;
  matchesCount: number;
  onDataChange: (data: TournamentData) => void;
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

export function TournamentControlSection({
  settings,
  teamsCount,
  matchesCount,
  onDataChange,
  onReload,
  showToast,
}: TournamentControlSectionProps) {
  const [name, setName] = useState(settings.name);
  const [subtitle, setSubtitle] = useState(settings.subtitle);
  const [saving, setSaving] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    setName(settings.name);
    setSubtitle(settings.subtitle);
  }, [settings.name, settings.subtitle]);

  async function handleImportBackup(file: File) {
    if (
      !window.confirm(
        "Obnovit turnaj ze zálohy? Aktuální týmy, zápasy, nastavení i stránky budou nahrazeny obsahem souboru."
      )
    ) {
      return;
    }
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || "Import zálohy selhal.", "error");
        return;
      }
      const next: TournamentData = await res.json();
      onDataChange(next);
      setName(next.settings.name);
      setSubtitle(next.settings.subtitle);
      showToast("Záloha byla úspěšně obnovena!");
    } catch {
      showToast("Neplatný JSON soubor se zálohou.", "error");
    } finally {
      setImporting(false);
    }
  }

  async function handleModeSwitch(mode: TournamentMode) {
    if (mode === settings.mode) return;
    setSwitchingMode(true);
    try {
      const res = await fetch("/api/admin/tournament", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || "Změna módu se nezdařila.", "error");
        return;
      }
      await onReload();
      showToast(
        mode === "LIVE"
          ? "Turnaj spuštěn! Pavouk a výsledky jsou nyní veřejně viditelné."
          : mode === "LOCK_IN"
          ? "Přepnuto do Lock-in fáze (viditelné jsou pouze týmy a počet hráčů, soupisky jsou skryté)."
          : "Přepnuto do módu Před turnajem (viditelné jsou přihlášené týmy včetně soupisek)."
      );
    } finally {
      setSwitchingMode(false);
    }
  }

  async function handleSaveInfo(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tournament", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, subtitle }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || "Uložení selhalo.", "error");
        return;
      }
      await onReload();
      showToast("Název a popis turnaje byly uloženy.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset(action: "CLEAR" | "RESEED") {
    const confirmMsg =
      action === "CLEAR"
        ? "Opravdu chcete smazat VŠECHNY týmy, hráče a zápasy? Tuto akci nelze vrátit."
        : "Opravdu chcete přepsat aktuální data ukázkovým turnajem (8 týmů + pavouk)?";
    if (!window.confirm(confirmMsg)) return;

    setResetLoading(true);
    try {
      const res = await fetch("/api/admin/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        showToast("Operace se nezdařila.", "error");
        return;
      }
      const next: TournamentData = await res.json();
      onDataChange(next);
      setName(next.settings.name);
      setSubtitle(next.settings.subtitle);
      showToast(
        action === "CLEAR"
          ? "Všechna testovací data byla smazána."
          : "Ukázková data byla úspěšně nahrána."
      );
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Main Mode Switcher */}
      <div className="hextech-card rounded-2xl p-6">
        <h2 className="font-display text-lg font-bold text-[#F0E6D2]">
          Mód zobrazení pro veřejnost
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Změna se okamžitě projeví všem hráčům a divákům na hlavní stránce.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <button
            type="button"
            disabled={switchingMode}
            onClick={() => handleModeSwitch("LOCK_IN")}
            className={`flex flex-col items-start rounded-2xl border p-5 text-left transition ${
              settings.mode === "LOCK_IN"
                ? "border-sky-400 bg-sky-500/15 shadow-[0_0_24px_-8px_rgba(56,189,248,0.5)]"
                : "border-slate-700/80 bg-slate-900/60 hover:border-slate-500"
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-sky-100">
                <Lock className="h-4 w-4 text-sky-400" />
                Lock-in fáze (Skryté soupisky)
              </span>
              {settings.mode === "LOCK_IN" && (
                <span className="shrink-0 rounded-full bg-sky-400 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950 uppercase">
                  Aktivní
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Veřejnost vidí pouze přihlášené týmy a počet hráčů v každém týmu.
              Jména hráčů, role, ranky ani detail soupisky nejsou viditelné.
            </p>
          </button>

          <button
            type="button"
            disabled={switchingMode}
            onClick={() => handleModeSwitch("PRE_TOURNAMENT")}
            className={`flex flex-col items-start rounded-2xl border p-5 text-left transition ${
              settings.mode === "PRE_TOURNAMENT"
                ? "border-[#C89B3C] bg-[#C89B3C]/15 shadow-[0_0_24px_-8px_rgba(200,155,60,0.5)]"
                : "border-slate-700/80 bg-slate-900/60 hover:border-slate-500"
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#F0E6D2]">
                <Sparkles className="h-4 w-4 text-[#C89B3C]" />
                Pouze přihlášené týmy (Před turnajem)
              </span>
              {settings.mode === "PRE_TOURNAMENT" && (
                <span className="shrink-0 rounded-full bg-[#C89B3C] px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950 uppercase">
                  Aktivní
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Veřejnost vidí pouze hlavičku turnaje a mřížku přihlášených týmů
              včetně detailu soupisek. Pavouk ani zápasy nejsou vůbec dostupné.
            </p>
          </button>

          <button
            type="button"
            disabled={switchingMode}
            onClick={() => handleModeSwitch("LIVE")}
            className={`flex flex-col items-start rounded-2xl border p-5 text-left transition ${
              settings.mode === "LIVE"
                ? "border-rose-500 bg-rose-500/15 shadow-[0_0_24px_-8px_rgba(244,63,94,0.5)]"
                : "border-slate-700/80 bg-slate-900/60 hover:border-slate-500"
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
                <Radio className="h-4 w-4 text-rose-400" />
                Turnaj spuštěn (Pavouk a výsledky)
              </span>
              {settings.mode === "LIVE" && (
                <span className="shrink-0 rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-extrabold text-white uppercase">
                  Aktivní
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Odemkne vizuální pavouk, aktuální skóre, průběh zápasů a
              zvýraznění vítězů. Přihlášené týmy zůstávají přístupné v záložce.
            </p>
          </button>
        </div>
      </div>

      {/* Tournament Title & Subtitle */}
      <form onSubmit={handleSaveInfo} className="hextech-card rounded-2xl p-6">
        <h2 className="font-display text-lg font-bold text-[#F0E6D2]">
          Základní informace o turnaji
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-wider text-sky-200/80 uppercase">
              Název turnaje
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-wider text-sky-200/80 uppercase">
              Podtitulek / datum konání
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="např. 20. prosince 2026 • 5v5 Tournament Draft"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#C89B3C]"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Ukládám..." : "Uložit změny"}</span>
          </button>
        </div>
      </form>

      {/* Data Management (Clear demo data / Reseed) */}
      <div className="hextech-card rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F0E6D2]">
              <Database className="h-5 w-5 text-sky-400" />
              Správa dat a ukázkový turnaj
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Aktuálně v databázi: <strong className="text-slate-200">{teamsCount}</strong>{" "}
              týmů a <strong className="text-slate-200">{matchesCount}</strong>{" "}
              zápasů. Testovací data můžete jedním kliknutím smazat.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href="/api/admin/backup"
              download="vanocni-lol-turnaj-zaloha.json"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <Download className="h-4 w-4" />
              <span>Stáhnout zálohu (JSON)</span>
            </a>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25">
              <Upload className="h-4 w-4" />
              <span>{importing ? "Obnovuji..." : "Nahrát zálohu (JSON)"}</span>
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                disabled={importing}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportBackup(f);
                  e.target.value = "";
                }}
              />
            </label>

            <button
              type="button"
              disabled={resetLoading}
              onClick={() => handleReset("RESEED")}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Obnovit ukázková data</span>
            </button>

            <button
              type="button"
              disabled={resetLoading}
              onClick={() => handleReset("CLEAR")}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>Smazat všechna data</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
