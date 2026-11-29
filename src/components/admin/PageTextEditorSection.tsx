"use client";

import { useEffect, useState } from "react";
import { Eye, Lock, Radio, RotateCcw, Save, Sparkles, Type } from "lucide-react";
import type {
  PublicTextsMap,
  TournamentData,
  TournamentMode,
} from "@/lib/types";
import { DEFAULT_PUBLIC_TEXTS } from "@/lib/constants";
import { PublicTournamentClient } from "../PublicTournamentClient";

interface PageTextEditorSectionProps {
  data: TournamentData;
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

export function PageTextEditorSection({
  data,
  onReload,
  showToast,
}: PageTextEditorSectionProps) {
  const [title, setTitle] = useState(data.settings.name);
  const [subtitle, setSubtitle] = useState(data.settings.subtitle);
  const [texts, setTexts] = useState<PublicTextsMap>({
    ...DEFAULT_PUBLIC_TEXTS,
    ...(data.settings.custom_texts ?? {}),
  });
  const [previewMode, setPreviewMode] = useState<TournamentMode>(
    data.settings.mode
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dirty) {
      setTitle(data.settings.name);
      setSubtitle(data.settings.subtitle);
      setTexts({
        ...DEFAULT_PUBLIC_TEXTS,
        ...(data.settings.custom_texts ?? {}),
      });
    }
  }, [data.settings, dirty]);

  useEffect(() => {
    setPreviewMode(data.settings.mode);
  }, [data.settings.mode]);

  function handleChangeText(key: keyof PublicTextsMap, value: string) {
    setTexts((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  function handleChangeTitle(value: string) {
    setTitle(value);
    setDirty(true);
  }

  function handleChangeSubtitle(value: string) {
    setSubtitle(value);
    setDirty(true);
  }

  function handleResetDefaults() {
    if (
      !window.confirm(
        "Obnovit všechny popisky na veřejné stránce na výchozí hodnoty?"
      )
    ) {
      return;
    }
    setTexts({ ...DEFAULT_PUBLIC_TEXTS });
    setDirty(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tournament", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: title,
          subtitle,
          custom_texts: texts,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || "Uložení textů selhalo.", "error");
        return;
      }
      setDirty(false);
      await onReload();
      showToast("Všechny upravené texty byly uloženy a zveřejněny!");
    } finally {
      setSaving(false);
    }
  }

  const previewData: TournamentData = {
    ...data,
    settings: {
      ...data.settings,
      name: title,
      subtitle,
      custom_texts: texts,
    },
  };

  return (
    <div className="space-y-4">
      {/* Sticky Toolbar */}
      <div className="hextech-card sticky top-3 z-30 flex flex-col justify-between gap-3 rounded-2xl border border-[#C89B3C]/50 px-5 py-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#F0E6D2]">
            <Type className="h-4 w-4 text-[#C89B3C]" />
            Živý vizuální editor textů stránky
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Klikněte na libovolný přerušovaně orámovaný text přímo v náhledu
            níže, přepište jej a poté uložte.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Preview mode toggle (does not change live mode, only lets admin edit texts in both views) */}
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950/80 p-1 text-xs">
            <button
              type="button"
              onClick={() => setPreviewMode("LOCK_IN")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                previewMode === "LOCK_IN"
                  ? "bg-sky-400 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              Lock-in
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("PRE_TOURNAMENT")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                previewMode === "PRE_TOURNAMENT"
                  ? "bg-[#C89B3C] text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Před turnajem
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("LIVE")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                previewMode === "LIVE"
                  ? "bg-rose-500 text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              LIVE
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Výchozí
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow transition ${
              dirty
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-400 text-slate-950 ring-2 ring-amber-300/60"
                : "bg-[#C89B3C]/80 text-slate-950 hover:bg-[#C89B3C]"
            } disabled:opacity-60`}
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {saving
                ? "Ukládám..."
                : dirty
                ? "Uložit změny *"
                : "Uložit texty"}
            </span>
          </button>
        </div>
      </div>

      {/* Live Preview Canvas */}
      <div className="overflow-hidden rounded-3xl border-2 border-dashed border-[#C89B3C]/45 bg-[#091428]/65">
        <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-950/80 px-4 py-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
            <Eye className="h-3.5 w-3.5" />
            Náhled veřejné stránky (
            {previewMode === "LIVE"
              ? "Mód LIVE"
              : previewMode === "LOCK_IN"
              ? "Mód Lock-in"
              : "Mód Před turnajem"}
            )
          </span>
          <span>Klikněte na jakýkoliv text pro okamžitou úpravu</span>
        </div>

        <PublicTournamentClient
          initialData={previewData}
          previewEdit={{
            forcedMode: previewMode,
            onChangeTitle: handleChangeTitle,
            onChangeSubtitle: handleChangeSubtitle,
            onChangeText: handleChangeText,
          }}
        />
      </div>
    </div>
  );
}
