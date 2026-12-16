"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CalendarPlus,
  ExternalLink,
  Eye,
  Info,
  Pencil,
  Save,
} from "lucide-react";
import type { CustomPage, TournamentSettings } from "@/lib/types";
import { PLAYER_RANKS } from "@/lib/constants";
import { RichContent } from "../RichContent";

interface PagesEditorSectionProps {
  pages: CustomPage[];
  settings: TournamentSettings;
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

export function PagesEditorSection({
  pages,
  settings,
  onReload,
  showToast,
}: PagesEditorSectionProps) {
  const [activeSlug, setActiveSlug] = useState<"informace" | "pravidla">(
    "informace"
  );
  const [viewMode, setViewMode] = useState<"split" | "edit" | "preview">(
    "split"
  );
  const [saving, setSaving] = useState(false);

  const currentPage = pages.find((p) => p.slug === activeSlug) ?? {
    slug: activeSlug,
    title: activeSlug === "informace" ? "Informace o turnaji" : "Pravidla turnaje",
    subtitle: "",
    content: "",
    updated_at: new Date().toISOString(),
  };

  const [title, setTitle] = useState(currentPage.title);
  const [subtitle, setSubtitle] = useState(currentPage.subtitle);
  const [content, setContent] = useState(currentPage.content);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setTitle(currentPage.title);
    setSubtitle(currentPage.subtitle);
    setContent(currentPage.content);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlug, pages]);

  function insertSnippet(snippet: string) {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}\n${snippet}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const before = content.slice(0, start);
    const after = content.slice(end);
    const next = `${before}${snippet}${after}`;
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  }

  function insertChangelogEntry() {
    const today = new Intl.DateTimeFormat("cs-CZ", {
      dateStyle: "short",
    }).format(new Date());
    insertSnippet(`\n### Aktualizace (${today})\n- Popište změnu zde...\n`);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/pages/${activeSlug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, subtitle, content }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || "Uložení stránky selhalo.", "error");
        return;
      }
      await onReload();
      showToast(
        activeSlug === "informace"
          ? "Stránka Informace byla uložena!"
          : "Stránka Pravidla byla uložena!"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Selector & Mode Toolbar */}
      <div className="hextech-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSlug("informace")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeSlug === "informace"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "border border-slate-700 bg-slate-900/70 text-slate-300 hover:text-white"
            }`}
          >
            <Info className="h-4 w-4" />
            Informace (/informace)
          </button>

          <button
            type="button"
            onClick={() => setActiveSlug("pravidla")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeSlug === "pravidla"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "border border-slate-700 bg-slate-900/70 text-slate-300 hover:text-white"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Pravidla (/pravidla)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950/80 p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("edit")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                viewMode === "edit"
                  ? "bg-slate-700 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              Editor
            </button>
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`hidden items-center gap-1 rounded-lg px-2.5 py-1 font-semibold lg:inline-flex ${
                viewMode === "split"
                  ? "bg-slate-700 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Vedle sebe
            </button>
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                viewMode === "preview"
                  ? "bg-slate-700 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Náhled
            </button>
          </div>

          <a
            href={`/${activeSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
          >
            <span>Otevřít stránku</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Form + Live Preview */}
      <form onSubmit={handleSave} className="space-y-5">
        <div className="hextech-card rounded-2xl p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-sky-200/80 uppercase">
                Nadpis stránky
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-sky-200/80 uppercase">
                Podtitulek
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Krátký popis obsahu stránky..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
              />
            </div>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 gap-5 ${
            viewMode === "split" ? "lg:grid-cols-2" : ""
          }`}
        >
          {/* Editor Pane */}
          {viewMode !== "preview" && (
            <div className="hextech-card flex flex-col rounded-2xl p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wider text-sky-200/80 uppercase">
                  Obsah stránky (podporuje formátování)
                </span>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => insertSnippet("\n## Nová sekce\n")}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-semibold text-slate-200 hover:border-[#C89B3C]"
                  >
                    + Nadpis
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet("**tučný text**")}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-bold text-slate-200 hover:border-[#C89B3C]"
                  >
                    Tučně
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet("\n- Položka seznamu\n")}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-semibold text-slate-200 hover:border-[#C89B3C]"
                  >
                    + Odrážka
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertSnippet("\n> Důležité upozornění pro hráče.\n")
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-semibold text-amber-200 hover:border-[#C89B3C]"
                  >
                    + Upozornění
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertSnippet("[Text odkazu](https://example.com)")
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-semibold text-sky-300 hover:border-[#C89B3C]"
                  >
                    + Odkaz
                  </button>
                  <button
                    type="button"
                    onClick={insertChangelogEntry}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 font-semibold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <CalendarPlus className="h-3 w-3" />
                    + Změna (datum)
                  </button>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        insertSnippet(`[rank:${e.target.value}]`);
                        e.target.value = "";
                      }
                    }}
                    className="rounded-lg border border-purple-400/50 bg-purple-500/15 px-2 py-1 font-semibold text-purple-200 outline-none"
                    title="Vloží barevný odznak ranku s ikonkou"
                  >
                    <option value="" className="bg-slate-900 text-slate-300">
                      + Vložit rank...
                    </option>
                    {PLAYER_RANKS.map((r) => (
                      <option
                        key={r.value}
                        value={r.label}
                        className="bg-slate-900 text-white"
                      >
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        insertSnippet(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="rounded-lg border border-sky-400/50 bg-sky-500/15 px-2 py-1 font-semibold text-sky-200 outline-none"
                    title="Vloží živou hodnotu z aktuálního Elo nastavení (aktualizuje se automaticky)"
                  >
                    <option value="" className="bg-slate-900 text-slate-300">
                      + Živá hodnota...
                    </option>
                    <option value="[limit]" className="bg-slate-900 text-white">
                      [limit] – Max. limit týmu ({settings.elo_max_threshold} b.)
                    </option>
                    <option value="[offrole]" className="bg-slate-900 text-white">
                      [offrole] – Offrole hranice ({settings.elo_offrole_threshold} b.)
                    </option>
                    <option value="[vaha_aktualni]" className="bg-slate-900 text-white">
                      [vaha_aktualni] – Váha akt. ranku ({settings.elo_current_weight ?? 60} %)
                    </option>
                    <option value="[vaha_peak]" className="bg-slate-900 text-white">
                      [vaha_peak] – Váha peaku ({100 - (settings.elo_current_weight ?? 60)} %)
                    </option>
                    <option value="[peak_roky]" className="bg-slate-900 text-white">
                      [peak_roky] – Peak zpětně ({settings.elo_peak_years ?? 2} r.)
                    </option>
                    <option value="[vaha_flex]" className="bg-slate-900 text-white">
                      [vaha_flex] – Váha FlexQ ({settings.elo_flex_weight ?? 100} %)
                    </option>
                    <option value="[body:Dia34]" className="bg-slate-900 text-white">
                      [body:Dia34] – Body Diamond IV–III
                    </option>
                    <option value="[body:Dia12]" className="bg-slate-900 text-white">
                      [body:Dia12] – Body Diamond II–I
                    </option>
                    <option value="[body:Master_0_99]" className="bg-slate-900 text-white">
                      [body:Master_0_99] – Body Master 0–99 LP
                    </option>
                    <option value="[body:Master_100_299]" className="bg-slate-900 text-white">
                      [body:Master_100_299] – Body Master 100–299 LP
                    </option>
                    <option value="[body:Master_300_499]" className="bg-slate-900 text-white">
                      [body:Master_300_499] – Body Master 300–499 LP
                    </option>
                  </select>
                  <button
                    type="button"
                    onClick={() => insertSnippet("\n[bodovani]\n")}
                    className="rounded-lg border border-[#C89B3C]/60 bg-[#C89B3C]/15 px-2 py-1 font-semibold text-amber-200 hover:bg-[#C89B3C]/25"
                    title="Vloží celou aktuální tabulku bodového ohodnocení ranků"
                  >
                    + Tabulka bodování
                  </button>
                </div>
              </div>

              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={18}
                placeholder="Pište informace nebo pravidla..."
                className="w-full flex-1 resize-y rounded-xl border border-slate-700 bg-slate-950/90 p-4 font-mono text-sm leading-relaxed text-slate-100 outline-none focus:border-[#C89B3C]"
              />

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? "Ukládám..." : "Uložit stránku"}</span>
                </button>
              </div>
            </div>
          )}

          {/* Live Preview Pane */}
          {viewMode !== "edit" && (
            <div className="hextech-card rounded-2xl border border-[#C89B3C]/35 p-6">
              <div className="mb-3 text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
                Živý náhled pro hráče
              </div>
              <h3 className="font-display hextech-gold-text text-2xl font-extrabold">
                {title}
              </h3>
              {subtitle && (
                <p className="mt-1 text-sm text-sky-100/80">{subtitle}</p>
              )}
              <div className="mt-5 border-t border-slate-800/80 pt-4">
                <RichContent content={content} settings={settings} />
              </div>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
