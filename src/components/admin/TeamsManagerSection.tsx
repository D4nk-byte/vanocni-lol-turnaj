"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Crown,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import type {
  Player,
  PlayerRank,
  PlayerRole,
  Team,
  TournamentSettings,
} from "@/lib/types";
import {
  PLAYER_RANKS,
  PLAYER_ROLES,
  TEAM_COLOR_PRESETS,
} from "@/lib/constants";
import { TeamAvatar } from "../TeamAvatar";
import { RoleIcon } from "../RoleIcon";
import { RankBadge } from "../RankBadge";
import { TeamEloChart } from "./TeamEloChart";
import { compressImageForUpload } from "@/lib/image-compress";

interface TeamsManagerSectionProps {
  teams: Team[];
  settings: TournamentSettings;
  onReload: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error") => void;
}

export function TeamsManagerSection({
  teams,
  settings,
  onReload,
  showToast,
}: TeamsManagerSectionProps) {
  // New team form
  const [teamName, setTeamName] = useState("");
  const [teamTag, setTeamTag] = useState("");
  const [teamColor, setTeamColor] = useState(TEAM_COLOR_PRESETS[0]);
  const [teamLogoUrl, setTeamLogoUrl] = useState("");
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [uploadingTeamIcon, setUploadingTeamIcon] = useState(false);
  const [uploadingEditIcon, setUploadingEditIcon] = useState(false);
  const [lookingUpNew, setLookingUpNew] = useState(false);
  const [lookingUpPlayerId, setLookingUpPlayerId] = useState<number | null>(null);

  async function uploadTeamIcon(
    file: File,
    onUrl: (url: string) => void,
    setBusy: (b: boolean) => void
  ) {
    setBusy(true);
    try {
      const optimized = await compressImageForUpload(file, 256, 0.85);
      const fd = new FormData();
      fd.append("file", optimized);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Nahrání ikonky týmu selhalo.", "error");
        return;
      }
      onUrl(json.url);
      showToast("Ikonka týmu byla nahrána.");
    } catch {
      showToast("Chyba při nahrávání obrázku.", "error");
    } finally {
      setBusy(false);
    }
  }

  // Expanded team IDs
  const [expandedTeamId, setExpandedTeamId] = useState<number | null>(
    teams[0]?.id ?? null
  );

  // Editing team state
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [editTeamForm, setEditTeamForm] = useState({
    name: "",
    tag: "",
    color: "#38BDF8",
    logo_url: "",
  });

  // New player form (per expanded team)
  const [newPlayer, setNewPlayer] = useState<{
    riot_id: string;
    role: PlayerRole;
    rank: PlayerRank;
    peak_rank: PlayerRank | "";
    flex_rank: PlayerRank | "";
    flex_peak_rank: PlayerRank | "";
    peak_is_all_time: boolean;
    profile_url: string;
  }>({
    riot_id: "",
    role: "TOP",
    rank: "GOLD",
    peak_rank: "",
    flex_rank: "",
    flex_peak_rank: "",
    peak_is_all_time: false,
    profile_url: "",
  });

  // Editing player state
  const [editingPlayerId, setEditingPlayerId] = useState<number | null>(null);
  const [editPlayerForm, setEditPlayerForm] = useState<{
    riot_id: string;
    role: PlayerRole;
    rank: PlayerRank;
    peak_rank: PlayerRank | "";
    profile_url: string;
  }>({
    riot_id: "",
    role: "TOP",
    rank: "UNRANKED",
    peak_rank: "",
    profile_url: "",
  });

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    setCreatingTeam(true);
    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: teamName,
          tag: teamTag,
          color: teamColor,
          logo_url: teamLogoUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Nepodařilo se přidat tým.", "error");
        return;
      }
      setTeamName("");
      setTeamTag("");
      setTeamLogoUrl("");
      setExpandedTeamId(json.team.id);
      await onReload();
      showToast(`Tým "${json.team.name}" byl přidán.`);
    } finally {
      setCreatingTeam(false);
    }
  }

  function startEditTeam(team: Team) {
    setEditingTeamId(team.id);
    setEditTeamForm({
      name: team.name,
      tag: team.tag,
      color: team.color,
      logo_url: team.logo_url,
    });
  }

  async function handleSaveTeam(teamId: number) {
    const res = await fetch(`/api/teams/${teamId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editTeamForm),
    });
    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || "Nepodařilo se uložit tým.", "error");
      return;
    }
    setEditingTeamId(null);
    await onReload();
    showToast("Tým byl upraven.");
  }

  async function handleDeleteTeam(team: Team) {
    if (
      !window.confirm(
        `Opravdu smazat tým "${team.name}" včetně všech jeho hráčů?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/teams/${team.id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Smazání týmu se nezdařilo.", "error");
      return;
    }
    await onReload();
    showToast(`Tým "${team.name}" byl smazán.`);
  }

  async function handleAddPlayer(e: React.FormEvent, teamId: number) {
    e.preventDefault();
    const res = await fetch("/api/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        team_id: teamId,
        ...newPlayer,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Nepodařilo se přidat hráče.", "error");
      return;
    }
    setNewPlayer({
      riot_id: "",
      role: "TOP",
      rank: "GOLD",
      peak_rank: "",
      flex_rank: "",
      flex_peak_rank: "",
      peak_is_all_time: false,
      profile_url: "",
    });
    await onReload();
    showToast(`Hráč "${json.player.riot_id}" byl přidán.`);
  }

  function startEditPlayer(player: Player) {
    setEditingPlayerId(player.id);
    setEditPlayerForm({
      riot_id: player.riot_id,
      role: player.role,
      rank: player.rank,
      peak_rank: player.peak_rank ?? "",
      profile_url: player.profile_url,
    });
  }

  async function handleSavePlayer(playerId: number) {
    const res = await fetch(`/api/players/${playerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...editPlayerForm,
        peak_rank: editPlayerForm.peak_rank || null,
      }),
    });
    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || "Nepodařilo se upravit hráče.", "error");
      return;
    }
    setEditingPlayerId(null);
    await onReload();
    showToast("Hráč byl upraven.");
  }

  async function handleToggleCaptain(player: Player) {
    const nextCaptain = !player.is_captain;
    const res = await fetch(`/api/players/${player.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_captain: nextCaptain }),
    });
    if (!res.ok) {
      showToast("Nepodařilo se změnit kapitána týmu.", "error");
      return;
    }
    await onReload();
    showToast(
      nextCaptain
        ? `${player.riot_id} je nyní kapitán týmu.`
        : `${player.riot_id} už není kapitán týmu.`
    );
  }

  async function handleDeletePlayer(player: Player) {
    const res = await fetch(`/api/players/${player.id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Nepodařilo se odebrat hráče.", "error");
      return;
    }
    await onReload();
    showToast(`Hráč "${player.riot_id}" byl odebrán.`);
  }

  async function handleUpdatePlayerPoints(
    playerId: number,
    customPoints: number | null
  ) {
    const res = await fetch(`/api/players/${playerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ custom_points: customPoints }),
    });
    if (!res.ok) {
      showToast("Nepodařilo se upravit body hráče.", "error");
      return;
    }
    await onReload();
    showToast(
      customPoints === null
        ? "Hráči byly vráceny výchozí body podle ranku."
        : `Individuální body hráče nastaveny na ${customPoints} b.`
    );
  }

  async function handleUpdatePlayerRanks(
    playerId: number,
    ranks: {
      rank: PlayerRank;
      peak_rank: PlayerRank | null;
      flex_rank: PlayerRank | null;
      flex_peak_rank: PlayerRank | null;
    }
  ) {
    const res = await fetch(`/api/players/${playerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ranks),
    });
    if (!res.ok) {
      showToast("Nepodařilo se upravit rank hráče.", "error");
      return;
    }
    await onReload();
    showToast("Solo/Flex ranky hráče byly uloženy.");
  }

  async function handleLookupNewPlayer() {
    if (!newPlayer.riot_id.trim()) {
      showToast("Nejdřív zadejte Riot ID hráče (např. Hráč#EUNE).", "error");
      return;
    }
    setLookingUpNew(true);
    try {
      const res = await fetch("/api/players/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          riot_id: newPlayer.riot_id,
          peak_years: settings.elo_peak_years ?? 2,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Nepodařilo se načíst profil z OP.GG.", "error");
        return;
      }
      setNewPlayer((prev) => ({
        ...prev,
        rank: json.rank as PlayerRank,
        peak_rank: (json.peak_rank as PlayerRank | null) ?? "",
        flex_rank: (json.flex_rank as PlayerRank | null) ?? "",
        flex_peak_rank: (json.flex_peak_rank as PlayerRank | null) ?? "",
        peak_is_all_time: Boolean(json.peak_is_all_time),
        profile_url: json.profile_url || prev.profile_url,
      }));
      showToast(`OP.GG načteno (${json.details}) – hodnoty můžete ještě upravit.`);
    } catch {
      showToast("Chyba při komunikaci s OP.GG.", "error");
    } finally {
      setLookingUpNew(false);
    }
  }

  async function handleLookupExistingPlayer(player: Player) {
    setLookingUpPlayerId(player.id);
    try {
      const res = await fetch("/api/players/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          riot_id: player.riot_id,
          peak_years: settings.elo_peak_years ?? 2,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Profil na OP.GG nebyl nalezen.", "error");
        return;
      }
      const patchRes = await fetch(`/api/players/${player.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rank: json.rank,
          peak_rank: json.peak_rank ?? null,
          flex_rank: json.flex_rank ?? null,
          flex_peak_rank: json.flex_peak_rank ?? null,
          peak_is_all_time: Boolean(json.peak_is_all_time),
          profile_url: json.profile_url,
        }),
      });
      if (!patchRes.ok) {
        showToast("Data z OP.GG se nepodařilo uložit.", "error");
        return;
      }
      await onReload();
      showToast(`${player.riot_id}: aktualizováno z OP.GG (${json.details}).`);
    } catch {
      showToast("Chyba při načítání OP.GG.", "error");
    } finally {
      setLookingUpPlayerId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Create Team Card */}
      <form onSubmit={handleCreateTeam} className="hextech-card rounded-2xl p-6">
        <h2 className="font-display text-lg font-bold text-[#F0E6D2]">
          Přidat nový tým
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Název týmu *
            </label>
            <input
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="např. Winterblessed Kings"
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Zkratka / TAG *
            </label>
            <input
              type="text"
              value={teamTag}
              onChange={(e) => setTeamTag(e.target.value.toUpperCase())}
              placeholder="např. WBK"
              maxLength={6}
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm uppercase text-white outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Ikonka / logo týmu (nahrát nebo URL)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={teamLogoUrl}
                onChange={(e) => setTeamLogoUrl(e.target.value)}
                placeholder="https://... nebo nahrajte →"
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white outline-none focus:border-[#C89B3C]"
              />
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingTeamIcon ? "..." : "Nahrát"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="hidden"
                  disabled={uploadingTeamIcon}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadTeamIcon(f, setTeamLogoUrl, setUploadingTeamIcon);
                    e.target.value = "";
                  }}
                />
              </label>
              {teamLogoUrl && (
                <button
                  type="button"
                  onClick={() => setTeamLogoUrl("")}
                  className="rounded-xl border border-slate-700 p-2 text-slate-400 hover:text-white"
                  title="Odebrat ikonku"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-sky-200/80 uppercase">
              Barva týmu
            </label>
            <div className="flex items-center gap-2">
              <div className="flex flex-wrap gap-1.5">
                {TEAM_COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTeamColor(c)}
                    className={`h-7 w-7 rounded-lg border-2 transition ${
                      teamColor === c
                        ? "scale-110 border-white"
                        : "border-transparent opacity-75 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
              <input
                type="color"
                value={teamColor}
                onChange={(e) => setTeamColor(e.target.value)}
                className="h-8 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={creatingTeam}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 px-5 py-2 text-sm font-bold text-slate-950 shadow transition hover:brightness-110 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>{creatingTeam ? "Přidávám..." : "Přidat tým"}</span>
          </button>
        </div>
      </form>

      {/* Teams List */}
      <div className="space-y-4">
        {teams.length === 0 ? (
          <div className="hextech-card rounded-2xl p-10 text-center text-sm text-slate-400">
            Zatím nejsou přidané žádné týmy. Přidejte první tým formulářem výše.
          </div>
        ) : (
          teams.map((team) => {
            const isExpanded = expandedTeamId === team.id;
            const isEditingTeam = editingTeamId === team.id;

            return (
              <div
                key={team.id}
                className="hextech-card overflow-hidden rounded-2xl border border-[#C89B3C]/30"
              >
                {/* Team Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  {isEditingTeam ? (
                    <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-4">
                      <input
                        type="text"
                        value={editTeamForm.name}
                        onChange={(e) =>
                          setEditTeamForm({ ...editTeamForm, name: e.target.value })
                        }
                        className="rounded-lg border border-slate-600 bg-slate-950 px-3 py-1.5 text-sm text-white"
                        placeholder="Název"
                      />
                      <input
                        type="text"
                        value={editTeamForm.tag}
                        maxLength={6}
                        onChange={(e) =>
                          setEditTeamForm({
                            ...editTeamForm,
                            tag: e.target.value.toUpperCase(),
                          })
                        }
                        className="rounded-lg border border-slate-600 bg-slate-950 px-3 py-1.5 text-sm uppercase text-white"
                        placeholder="TAG"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editTeamForm.logo_url}
                          onChange={(e) =>
                            setEditTeamForm({
                              ...editTeamForm,
                              logo_url: e.target.value,
                            })
                          }
                          className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                          placeholder="Ikonka (URL / nahrát)"
                        />
                        <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploadingEditIcon ? "..." : "Nahrát"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                            className="hidden"
                            disabled={uploadingEditIcon}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f)
                                uploadTeamIcon(
                                  f,
                                  (url) =>
                                    setEditTeamForm((prev) => ({
                                      ...prev,
                                      logo_url: url,
                                    })),
                                  setUploadingEditIcon
                                );
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {editTeamForm.logo_url && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditTeamForm({ ...editTeamForm, logo_url: "" })
                            }
                            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                            title="Odebrat ikonku"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={editTeamForm.color}
                          onChange={(e) =>
                            setEditTeamForm({
                              ...editTeamForm,
                              color: e.target.value,
                            })
                          }
                          className="h-8 w-10 cursor-pointer rounded border border-slate-600 bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveTeam(team.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Uložit
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTeamId(null)}
                          className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedTeamId(isExpanded ? null : team.id)
                      }
                      className="flex flex-1 items-center gap-3.5 text-left"
                    >
                      <TeamAvatar team={team} size="md" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-[#F0E6D2]">
                            {team.name}
                          </span>
                          <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] font-bold text-sky-300">
                            [{team.tag}]
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {team.players.length}{" "}
                          {team.players.length === 1
                            ? "hráč"
                            : team.players.length >= 2 &&
                              team.players.length <= 4
                            ? "hráči"
                            : "hráčů"}{" "}
                          na soupisce
                        </div>
                      </div>
                    </button>
                  )}

                  {!isEditingTeam && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditTeam(team)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-400/50 hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Upravit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTeam(team)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Smazat
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTeamId(isExpanded ? null : team.id)
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900/70 p-1.5 text-slate-300 hover:text-white"
                        aria-label="Rozbalit soupisku"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Expanded Roster Manager */}
                {isExpanded && (
                  <div className="border-t border-slate-800/90 bg-slate-950/45 px-5 py-5">
                    <h3 className="mb-3 text-xs font-semibold tracking-widest text-sky-300/80 uppercase">
                      Hráči v týmu {team.name}
                    </h3>

                    {/* Existing players */}
                    {team.players.length > 0 && (
                      <div className="mb-4 space-y-2">
                        {team.players.map((player) => {
                          const isEditingPlayer = editingPlayerId === player.id;
                          if (isEditingPlayer) {
                            return (
                              <div
                                key={player.id}
                                className="grid grid-cols-1 gap-2 rounded-xl border border-[#C89B3C]/50 bg-slate-900/80 p-3 md:grid-cols-12"
                              >
                                <input
                                  type="text"
                                  value={editPlayerForm.riot_id}
                                  onChange={(e) =>
                                    setEditPlayerForm({
                                      ...editPlayerForm,
                                      riot_id: e.target.value,
                                    })
                                  }
                                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white md:col-span-3"
                                  placeholder="Riot ID#TAG"
                                />
                                <select
                                  value={editPlayerForm.role}
                                  onChange={(e) =>
                                    setEditPlayerForm({
                                      ...editPlayerForm,
                                      role: e.target.value as PlayerRole,
                                    })
                                  }
                                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white md:col-span-2"
                                >
                                  {PLAYER_ROLES.map((r) => (
                                    <option key={r.value} value={r.value}>
                                      {r.label}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={editPlayerForm.rank}
                                  onChange={(e) =>
                                    setEditPlayerForm({
                                      ...editPlayerForm,
                                      rank: e.target.value as PlayerRank,
                                    })
                                  }
                                  title="Aktuální rank"
                                  className="rounded-lg border border-sky-500/40 bg-slate-950 px-2.5 py-1.5 text-xs text-white md:col-span-2"
                                >
                                  {PLAYER_RANKS.map((r) => (
                                    <option key={r.value} value={r.value}>
                                      Akt: {r.label}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={editPlayerForm.peak_rank}
                                  onChange={(e) =>
                                    setEditPlayerForm({
                                      ...editPlayerForm,
                                      peak_rank: e.target.value as PlayerRank | "",
                                    })
                                  }
                                  title="Peak rank"
                                  className="rounded-lg border border-purple-500/40 bg-slate-950 px-2.5 py-1.5 text-xs text-purple-200 md:col-span-2"
                                >
                                  <option value="">Peak: stejný</option>
                                  {PLAYER_RANKS.map((r) => (
                                    <option key={r.value} value={r.value}>
                                      Peak: {r.label}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="url"
                                  value={editPlayerForm.profile_url}
                                  onChange={(e) =>
                                    setEditPlayerForm({
                                      ...editPlayerForm,
                                      profile_url: e.target.value,
                                    })
                                  }
                                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white md:col-span-2"
                                  placeholder="URL profilu"
                                />
                                <div className="flex items-center justify-end gap-1.5 md:col-span-1">
                                  <button
                                    type="button"
                                    onClick={() => handleSavePlayer(player.id)}
                                    className="rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-bold text-slate-950"
                                  >
                                    Uložit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPlayerId(null)}
                                    className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={player.id}
                              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                                player.is_captain
                                  ? "border-[#C89B3C]/60 bg-[#C89B3C]/10"
                                  : "border-slate-800 bg-slate-900/65"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <RoleIcon
                                  role={player.role}
                                  className="h-4 w-4"
                                  showLabel
                                />
                                <span className="font-semibold text-slate-100">
                                  {player.riot_id}
                                </span>
                                {player.is_captain && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-[#F0C75E]/55 bg-[#C89B3C]/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#F7DC88] uppercase">
                                    <Crown className="h-3 w-3 text-[#F0C75E]" />
                                    Kapitán
                                  </span>
                                )}
                                <RankBadge rank={player.rank} compact />
                                {player.peak_rank &&
                                  player.peak_rank !== player.rank && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-purple-400/35 bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200">
                                      Peak:
                                      <RankBadge
                                        rank={player.peak_rank}
                                        compact
                                      />
                                    </span>
                                  )}
                                {player.profile_url && (
                                  <a
                                    href={player.profile_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-sky-300 hover:underline"
                                  >
                                    Profil
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleCaptain(player)}
                                  className={`rounded-lg border p-1.5 transition ${
                                    player.is_captain
                                      ? "border-[#F0C75E]/70 bg-[#C89B3C]/25 text-[#F7DC88] hover:bg-[#C89B3C]/35"
                                      : "border-slate-700 text-slate-400 hover:border-[#C89B3C]/50 hover:text-[#F7DC88]"
                                  }`}
                                  title={
                                    player.is_captain
                                      ? "Odebrat roli kapitána"
                                      : "Označit jako kapitána týmu"
                                  }
                                >
                                  <Crown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={lookingUpPlayerId === player.id}
                                  onClick={() => handleLookupExistingPlayer(player)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
                                  title="Automaticky najít OP.GG, aktuální rank a peak rank podle nicku"
                                >
                                  {lookingUpPlayerId === player.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" />
                                  )}
                                  <span className="hidden sm:inline">OP.GG</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => startEditPlayer(player)}
                                  className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:border-amber-400/50 hover:text-white"
                                  title="Upravit hráče"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePlayer(player)}
                                  className="rounded-lg border border-rose-500/35 p-1.5 text-rose-300 hover:bg-rose-500/20"
                                  title="Odebrat hráče"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Add Player Form */}
                    <form
                      onSubmit={(e) => handleAddPlayer(e, team.id)}
                      className="space-y-2.5 rounded-xl border border-dashed border-slate-700/90 bg-slate-900/40 p-3.5"
                    >
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                        <div className="flex gap-1.5 md:col-span-4">
                          <input
                            type="text"
                            value={newPlayer.riot_id}
                            onChange={(e) =>
                              setNewPlayer({ ...newPlayer, riot_id: e.target.value })
                            }
                            placeholder="Riot ID (např. Hráč#EUNE)"
                            required
                            className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-white outline-none focus:border-[#C89B3C]"
                          />
                          <button
                            type="button"
                            disabled={lookingUpNew || !newPlayer.riot_id.trim()}
                            onClick={handleLookupNewPlayer}
                            title="Najít OP.GG a automaticky doplnit aktuální + peak rank"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#C89B3C]/55 bg-[#C89B3C]/15 px-2.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-[#C89B3C]/25 disabled:opacity-50"
                          >
                            {lookingUpNew ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            <span>OP.GG</span>
                          </button>
                        </div>

                        <select
                          value={newPlayer.role}
                          onChange={(e) =>
                            setNewPlayer({
                              ...newPlayer,
                              role: e.target.value as PlayerRole,
                            })
                          }
                          className="rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-white outline-none focus:border-[#C89B3C] md:col-span-2"
                        >
                          {PLAYER_ROLES.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>

                        <select
                          value={newPlayer.rank}
                          onChange={(e) =>
                            setNewPlayer({
                              ...newPlayer,
                              rank: e.target.value as PlayerRank,
                            })
                          }
                          title="Aktuální rank"
                          className="rounded-lg border border-sky-500/40 bg-slate-950/90 px-3 py-2 text-xs text-white outline-none focus:border-sky-400 md:col-span-2"
                        >
                          {PLAYER_RANKS.map((r) => (
                            <option key={r.value} value={r.value}>
                              Akt: {r.label}
                            </option>
                          ))}
                        </select>

                        <select
                          value={newPlayer.peak_rank}
                          onChange={(e) =>
                            setNewPlayer({
                              ...newPlayer,
                              peak_rank: e.target.value as PlayerRank | "",
                            })
                          }
                          title="Peak rank (volitelné)"
                          className="rounded-lg border border-purple-500/40 bg-slate-950/90 px-3 py-2 text-xs text-purple-200 outline-none focus:border-purple-400 md:col-span-2"
                        >
                          <option value="">Peak: stejný</option>
                          {PLAYER_RANKS.map((r) => (
                            <option key={r.value} value={r.value}>
                              Peak: {r.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="submit"
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-200 ring-1 ring-sky-400/50 transition hover:bg-sky-500/30 md:col-span-2"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Přidat
                        </button>
                      </div>

                      <input
                        type="url"
                        value={newPlayer.profile_url}
                        onChange={(e) =>
                          setNewPlayer({
                            ...newPlayer,
                            profile_url: e.target.value,
                          })
                        }
                        placeholder="OP.GG / U.GG odkaz (doplní se automaticky tlačítkem OP.GG, nebo zadejte ručně)"
                        className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs text-white outline-none focus:border-[#C89B3C]"
                      />
                    </form>

                    {/* Live Elo strength preview right inside team */}
                    <div className="mt-5">
                      <TeamEloChart
                        team={team}
                        rankPoints={settings.rank_points}
                        offroleThreshold={settings.elo_offrole_threshold}
                        maxThreshold={settings.elo_max_threshold}
                        currentWeight={settings.elo_current_weight ?? 60}
                        flexWeight={settings.elo_flex_weight ?? 100}
                        onUpdatePlayerPoints={handleUpdatePlayerPoints}
                        onUpdatePlayerRanks={handleUpdatePlayerRanks}
                        showHeader={false}
                      />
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
