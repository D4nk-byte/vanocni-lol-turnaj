"use client";

import { useState } from "react";
import {
  Edit3,
  ExternalLink,
  Gift,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Sponsor } from "@/lib/types";
import { SponsorBadge } from "../SponsorsSection";

interface SponsorsManagerSectionProps {
  sponsors: Sponsor[];
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

const EMOJI_PRESETS = ["🎁", "⚡", "❄️", "🏆", "🎮", "☕", "💎", "🔥", "🎄", "⭐"];

export function SponsorsManagerSection({
  sponsors,
  onReload,
  showToast,
}: SponsorsManagerSectionProps) {
  const [name, setName] = useState("");
  const [tier, setTier] = useState("Partner");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [emoji, setEmoji] = useState("🎁");
  const [iconUrl, setIconUrl] = useState("");
  const [creating, setCreating] = useState(false);
  const [uploadingNew, setUploadingNew] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    tier: "",
    website_url: "",
    emoji: "",
    icon_url: "",
  });
  const [uploadingEdit, setUploadingEdit] = useState(false);

  async function uploadImage(
    file: File,
    onUrl: (url: string) => void,
    setBusy: (b: boolean) => void
  ) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Nahrání ikonky selhalo.", "error");
        return;
      }
      onUrl(json.url);
      showToast("Ikonka byla úspěšně nahrána.");
    } catch {
      showToast("Chyba při nahrávání obrázku.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/sponsors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          tier,
          website_url: websiteUrl,
          emoji,
          icon_url: iconUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Nepodařilo se přidat sponzora.", "error");
        return;
      }
      setName("");
      setTier("Partner");
      setWebsiteUrl("");
      setEmoji("🎁");
      setIconUrl("");
      await onReload();
      showToast(`Sponzor "${json.sponsor.name}" byl přidán.`);
    } finally {
      setCreating(false);
    }
  }

  function startEdit(s: Sponsor) {
    setEditingId(s.id);
    setEditForm({
      name: s.name,
      tier: s.tier,
      website_url: s.website_url,
      emoji: s.emoji,
      icon_url: s.icon_url,
    });
  }

  async function handleSave(id: number) {
    const res = await fetch(`/api/sponsors/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || "Nepodařilo se uložit sponzora.", "error");
      return;
    }
    setEditingId(null);
    await onReload();
    showToast("Sponzor byl upraven.");
  }

  async function handleDelete(s: Sponsor) {
    if (!window.confirm(`Opravdu smazat sponzora "${s.name}"?`)) return;
    const res = await fetch(`/api/sponsors/${s.id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Smazání sponzora se nezdařilo.", "error");
      return;
    }
    await onReload();
    showToast(`Sponzor "${s.name}" byl smazán.`);
  }

  return (
    <div className="space-y-6">
      {/* Add Sponsor Form */}
      <form onSubmit={handleCreate} className="hextech-card rounded-2xl p-6">
        <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F0E6D2]">
          <Gift className="h-5 w-5 text-[#C89B3C]" />
          Přidat sponzora / partnera
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Sponzoři se zobrazují na veřejné stránce turnaje. Můžete jim nastavit
          odkaz na web, emoji nebo vlastní obrázkovou ikonku.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Název sponzora *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="např. Hextech Gear"
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Role / popisek (volitelné)
            </label>
            <input
              type="text"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
              placeholder="např. Hlavní partner, Ceny do turnaje"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Odkaz na web (volitelné)
            </label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
            />
          </div>

          {/* Emoji selector */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Emoji (pokud není obrázek)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                maxLength={8}
                className="w-16 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-center text-base text-white outline-none focus:border-[#C89B3C]"
              />
              <div className="flex flex-wrap gap-1">
                {EMOJI_PRESETS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEmoji(em)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border text-sm transition ${
                      emoji === em
                        ? "border-[#C89B3C] bg-[#C89B3C]/20"
                        : "border-slate-700/80 bg-slate-900/70 hover:border-slate-500"
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Icon URL + Upload */}
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Obrázková ikonka / logo (nahrát nebo URL)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
                placeholder="https://... nebo nahrajte soubor →"
                className="min-w-[200px] flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingNew ? "Nahrávám..." : "Nahrát obrázek"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="hidden"
                  disabled={uploadingNew}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadImage(f, setIconUrl, setUploadingNew);
                    e.target.value = "";
                  }}
                />
              </label>
              {iconUrl && (
                <button
                  type="button"
                  onClick={() => setIconUrl("")}
                  className="rounded-xl border border-slate-700 p-2 text-slate-400 hover:text-white"
                  title="Odebrat obrázek"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2 text-sm font-bold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>{creating ? "Přidávám..." : "Přidat sponzora"}</span>
          </button>
        </div>
      </form>

      {/* Sponsors List */}
      <div className="space-y-3">
        {sponsors.length === 0 ? (
          <div className="hextech-card rounded-2xl p-10 text-center text-sm text-slate-400">
            Zatím nejsou přidaní žádní sponzoři.
          </div>
        ) : (
          sponsors.map((sponsor) => {
            const isEditing = editingId === sponsor.id;

            return (
              <div
                key={sponsor.id}
                className="hextech-card rounded-2xl border border-[#C89B3C]/30 p-4"
              >
                {isEditing ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, name: e.target.value })
                      }
                      placeholder="Název"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white md:col-span-3"
                    />
                    <input
                      type="text"
                      value={editForm.tier}
                      onChange={(e) =>
                        setEditForm({ ...editForm, tier: e.target.value })
                      }
                      placeholder="Popisek"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white md:col-span-2"
                    />
                    <input
                      type="url"
                      value={editForm.website_url}
                      onChange={(e) =>
                        setEditForm({ ...editForm, website_url: e.target.value })
                      }
                      placeholder="URL webu"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white md:col-span-3"
                    />
                    <input
                      type="text"
                      value={editForm.emoji}
                      onChange={(e) =>
                        setEditForm({ ...editForm, emoji: e.target.value })
                      }
                      placeholder="Emoji"
                      maxLength={8}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-center text-sm text-white md:col-span-1"
                    />
                    <div className="flex items-center gap-1.5 md:col-span-3">
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingEdit ? "..." : "Ikonka"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                          className="hidden"
                          disabled={uploadingEdit}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f)
                              uploadImage(
                                f,
                                (url) => setEditForm((p) => ({ ...p, icon_url: url })),
                                setUploadingEdit
                              );
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {editForm.icon_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditForm({ ...editForm, icon_url: "" })
                          }
                          className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                          title="Odebrat obrázek"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSave(sponsor.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Uložit
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <SponsorBadge sponsor={sponsor} />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-[#F0E6D2]">
                            {sponsor.name}
                          </span>
                          {sponsor.tier && (
                            <span className="rounded border border-[#C89B3C]/40 bg-[#C89B3C]/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 uppercase">
                              {sponsor.tier}
                            </span>
                          )}
                        </div>
                        {sponsor.website_url ? (
                          <a
                            href={sponsor.website_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-xs text-sky-300 hover:underline"
                          >
                            {sponsor.website_url}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="mt-0.5 block text-xs text-slate-500">
                            Bez odkazu na web
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(sponsor)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-400/50 hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Upravit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(sponsor)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Smazat
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
