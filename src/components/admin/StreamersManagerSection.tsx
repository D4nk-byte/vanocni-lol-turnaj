"use client";

import { useState } from "react";
import {
  Edit3,
  ExternalLink,
  Plus,
  Radio,
  Save,
  Trash2,
  Tv,
  Upload,
  X,
} from "lucide-react";
import type { Streamer, StreamPlatform } from "@/lib/types";

interface StreamersManagerSectionProps {
  streamers: Streamer[];
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

const PLATFORMS: { value: StreamPlatform; label: string }[] = [
  { value: "TWITCH", label: "Twitch" },
  { value: "YOUTUBE", label: "YouTube" },
  { value: "KICK", label: "Kick" },
  { value: "OTHER", label: "Jiný web" },
];

export function StreamersManagerSection({
  streamers,
  onReload,
  showToast,
}: StreamersManagerSectionProps) {
  const [name, setName] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [platform, setPlatform] = useState<StreamPlatform>("TWITCH");
  const [description, setDescription] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isLive, setIsLive] = useState(true);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    stream_url: string;
    platform: StreamPlatform;
    description: string;
    avatar_url: string;
    is_live: boolean;
  }>({
    name: "",
    stream_url: "",
    platform: "TWITCH",
    description: "",
    avatar_url: "",
    is_live: false,
  });

  async function uploadAvatar(
    file: File,
    onUrl: (url: string) => void
  ) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Nahrání avataru selhalo.", "error");
        return;
      }
      onUrl(json.url);
      showToast("Avatar streamera byl nahrán.");
    } finally {
      setUploading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/streamers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          stream_url: streamUrl,
          platform,
          description,
          avatar_url: avatarUrl,
          is_live: isLive,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Nepodařilo se přidat streamera.", "error");
        return;
      }
      setName("");
      setStreamUrl("");
      setDescription("");
      setAvatarUrl("");
      setIsLive(true);
      await onReload();
      showToast(`Streamer "${json.streamer.name}" byl přidán.`);
    } finally {
      setCreating(false);
    }
  }

  async function toggleLive(s: Streamer) {
    const res = await fetch(`/api/streamers/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_live: !s.is_live }),
    });
    if (!res.ok) {
      showToast("Nepodařilo se přepnout stav streamu.", "error");
      return;
    }
    await onReload();
    showToast(
      !s.is_live
        ? `${s.name} je nyní označen jako LIVE!`
        : `${s.name} byl přepnut na Offline.`
    );
  }

  function startEdit(s: Streamer) {
    setEditingId(s.id);
    setEditForm({
      name: s.name,
      stream_url: s.stream_url,
      platform: s.platform,
      description: s.description,
      avatar_url: s.avatar_url,
      is_live: s.is_live,
    });
  }

  async function handleSave(id: number) {
    const res = await fetch(`/api/streamers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || "Uložení streamera selhalo.", "error");
      return;
    }
    setEditingId(null);
    await onReload();
    showToast("Streamer byl upraven.");
  }

  async function handleDelete(s: Streamer) {
    if (!window.confirm(`Opravdu smazat streamera "${s.name}"?`)) return;
    const res = await fetch(`/api/streamers/${s.id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Smazání streamera selhalo.", "error");
      return;
    }
    await onReload();
    showToast(`Streamer "${s.name}" byl smazán.`);
  }

  return (
    <div className="space-y-6">
      {/* Add Streamer Form */}
      <form onSubmit={handleCreate} className="hextech-card rounded-2xl p-6">
        <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F0E6D2]">
          <Tv className="h-5 w-5 text-rose-400" />
          Přidat streamera / živý přenos
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Stačí vložit <strong>odkaz na stream</strong> (např.{" "}
          <code className="text-sky-300">https://twitch.tv/jmeno</code>) – jméno
          kanálu, avatar i stav <strong>LIVE / Offline</strong> se u Twitche
          načtou automaticky!
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Odkaz na stream (URL) *
            </label>
            <input
              type="url"
              value={streamUrl}
              onChange={(e) => {
                const v = e.target.value;
                setStreamUrl(v);
                const lower = v.toLowerCase();
                if (lower.includes("twitch.tv")) setPlatform("TWITCH");
                else if (lower.includes("youtube.com") || lower.includes("youtu.be"))
                  setPlatform("YOUTUBE");
                else if (lower.includes("kick.com")) setPlatform("KICK");
                // Auto-fill channel name from URL if name hasn't been typed manually
                try {
                  const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
                  const seg = u.pathname.split("/").filter(Boolean)[0] || "";
                  if (seg && !name) {
                    setName(seg.replace(/^@/, ""));
                  }
                } catch {
                  // ignore partial URL while typing
                }
              }}
              placeholder="https://twitch.tv/jmeno_kanalu"
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Jméno kanálu (vyplní se samo z URL)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Automaticky podle odkazu..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Platforma
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as StreamPlatform)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
            >
              {PLATFORMS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Popisek (volitelné)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="např. Hlavní komentovaný přenos / POV Mid"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Avatar / ikonka (volitelné)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="URL nebo nahrát →"
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
              />
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploading ? "..." : "Nahrát"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadAvatar(f, setAvatarUrl);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>

          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Radio className="h-4 w-4 text-rose-400" />
                Právě vysílá (LIVE)
              </span>
              <input
                type="checkbox"
                checked={isLive}
                onChange={(e) => setIsLive(e.target.checked)}
                className="h-4 w-4 accent-rose-500"
              />
            </label>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2 text-sm font-bold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>{creating ? "Přidávám..." : "Přidat streamera"}</span>
          </button>
        </div>
      </form>

      {/* Streamers List */}
      <div className="space-y-3">
        {streamers.length === 0 ? (
          <div className="hextech-card rounded-2xl p-10 text-center text-sm text-slate-400">
            Zatím nejsou přidaní žádní streameři.
          </div>
        ) : (
          streamers.map((streamer) => {
            const isEditing = editingId === streamer.id;

            return (
              <div
                key={streamer.id}
                className="hextech-card rounded-2xl border border-[#C89B3C]/30 p-4"
              >
                {isEditing ? (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, name: e.target.value })
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white md:col-span-2"
                    />
                    <input
                      type="url"
                      value={editForm.stream_url}
                      onChange={(e) =>
                        setEditForm({ ...editForm, stream_url: e.target.value })
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white md:col-span-3"
                    />
                    <select
                      value={editForm.platform}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          platform: e.target.value as StreamPlatform,
                        })
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white md:col-span-2"
                    >
                      {PLATFORMS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editForm.description}
                      onChange={(e) =>
                        setEditForm({ ...editForm, description: e.target.value })
                      }
                      placeholder="Popisek"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white md:col-span-3"
                    />
                    <div className="flex items-center justify-end gap-1.5 md:col-span-2">
                      <button
                        type="button"
                        onClick={() => handleSave(streamer.id)}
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
                      {streamer.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={streamer.avatar_url}
                          alt={streamer.name}
                          className="h-11 w-11 rounded-xl border border-slate-700 object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-sky-300">
                          <Tv className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-[#F0E6D2]">
                            {streamer.name}
                          </span>
                          <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-sky-300 uppercase">
                            {streamer.platform}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          {streamer.description && (
                            <span>{streamer.description}</span>
                          )}
                          <a
                            href={streamer.stream_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-300 hover:underline"
                          >
                            {streamer.stream_url}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleLive(streamer)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
                          streamer.is_live
                            ? "border-rose-500 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                            : "border-slate-700 bg-slate-900 text-slate-400 hover:border-rose-500/50 hover:text-rose-200"
                        }`}
                      >
                        <Radio
                          className={`h-3.5 w-3.5 ${
                            streamer.is_live ? "animate-pulse text-rose-400" : ""
                          }`}
                        />
                        {streamer.is_live ? "LIVE (přepnout na Offline)" : "Offline (spustit LIVE)"}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(streamer)}
                        className="rounded-lg border border-slate-700 bg-slate-900/70 p-2 text-slate-300 hover:border-amber-400/50 hover:text-white"
                        title="Upravit"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(streamer)}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
                        title="Smazat"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
