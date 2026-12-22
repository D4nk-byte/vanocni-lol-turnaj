"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  Lock,
  Radio,
  Snowflake,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import type {
  PublicTextsMap,
  Team,
  TournamentData,
  TournamentMode,
  TournamentSettings,
} from "@/lib/types";
import { DEFAULT_PUBLIC_TEXTS, getTeamEloStatus } from "@/lib/constants";
import { WinterSkinBackground } from "./WinterSkinBackground";
import { TeamAvatar } from "./TeamAvatar";
import { TeamDetailModal } from "./TeamDetailModal";
import { BracketView } from "./BracketView";
import { RoleIcon } from "./RoleIcon";
import { SponsorsSection } from "./SponsorsSection";
import { EditableText } from "./EditableText";
import { PublicNavBar } from "./PublicNavBar";
import { StreamersBar } from "./StreamersBar";

export interface PreviewEditConfig {
  forcedMode?: TournamentMode;
  onChangeTitle: (value: string) => void;
  onChangeSubtitle: (value: string) => void;
  onChangeText: (key: keyof PublicTextsMap, value: string) => void;
}

interface PublicTournamentClientProps {
  initialData: TournamentData;
  previewEdit?: PreviewEditConfig;
}

export function PublicTournamentClient({
  initialData,
  previewEdit,
}: PublicTournamentClientProps) {
  const [data, setData] = useState<TournamentData>(initialData);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"bracket" | "teams">("bracket");

  const isPreview = Boolean(previewEdit);

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const selectedTeam =
    data.teams.find((t) => t.id === selectedTeamId) ?? null;

  async function refreshData() {
    if (isPreview) return;
    try {
      const res = await fetch("/api/tournament", { cache: "no-store" });
      if (res.ok) {
        const next: TournamentData = await res.json();
        setData(next);
      }
    } catch {
      // Ignore transient network errors
    }
  }

  useEffect(() => {
    if (isPreview) return;
    // Immediately refresh live streamer statuses in background without blocking initial SSR paint
    refreshData();

    const intervalMs = data.settings.mode === "LIVE" ? 30000 : 60000;
    const timer = setInterval(() => {
      // Never waste server bandwidth or keep free instances awake from hidden background tabs
      if (typeof document !== "undefined" && document.hidden) return;
      refreshData();
    }, intervalMs);

    const onVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        refreshData();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPreview, data.settings.mode]);

  const effectiveMode = previewEdit?.forcedMode ?? data.settings.mode;
  const isLive = effectiveMode === "LIVE";
  const isLockIn = effectiveMode === "LOCK_IN";
  const texts: PublicTextsMap = {
    ...DEFAULT_PUBLIC_TEXTS,
    ...(data.settings.custom_texts ?? {}),
  };

  const liveMatchesCount = data.matches.filter((m) => m.status === "LIVE").length;
  const finishedMatchesCount = data.matches.filter(
    (m) => m.status === "FINISHED"
  ).length;
  const totalPlayers = data.teams.reduce(
    (acc, team) => acc + (team.player_count ?? team.players.length),
    0
  );

  return (
    <div className={isPreview ? "relative" : "relative min-h-screen"}>
      {!isPreview && <WinterSkinBackground />}

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PublicNavBar
          active="home"
          tournamentName={data.settings.name}
          texts={texts}
          editable={isPreview}
          onChangeText={previewEdit?.onChangeText}
        />

        {/* Hero / Winterblessed Hextech Banner */}
        <header className="hextech-card animate-tab-enter relative overflow-hidden rounded-3xl border border-[#C89B3C]/40 px-6 py-10 sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-sky-400/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -bottom-16 h-56 w-56 rounded-full bg-[#C89B3C]/15 blur-3xl"
          />

          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-3xl">
              <div className="mb-4 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold tracking-wider text-sky-200 uppercase">
                  <Snowflake className="h-3.5 w-3.5 text-sky-300" />
                  <EditableText
                    value={texts.edition_badge}
                    editable={isPreview}
                    onChange={(v) => previewEdit?.onChangeText("edition_badge", v)}
                  />
                </span>

                {isLive ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/60 bg-rose-500/20 px-3 py-1 text-xs font-bold tracking-wider text-rose-200 uppercase">
                    <Radio className="h-3.5 w-3.5 animate-pulse text-rose-400" />
                    <EditableText
                      value={texts.status_live_badge}
                      editable={isPreview}
                      onChange={(v) =>
                        previewEdit?.onChangeText("status_live_badge", v)
                      }
                    />
                  </span>
                ) : isLockIn ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/60 bg-sky-500/20 px-3 py-1 text-xs font-bold tracking-wider text-sky-200 uppercase">
                    <Lock className="h-3.5 w-3.5 text-sky-300" />
                    <EditableText
                      value={texts.status_lockin_badge}
                      editable={isPreview}
                      onChange={(v) =>
                        previewEdit?.onChangeText("status_lockin_badge", v)
                      }
                    />
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C89B3C]/60 bg-[#C89B3C]/15 px-3 py-1 text-xs font-bold tracking-wider text-amber-200 uppercase">
                    <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" />
                    <EditableText
                      value={texts.status_pre_badge}
                      editable={isPreview}
                      onChange={(v) =>
                        previewEdit?.onChangeText("status_pre_badge", v)
                      }
                    />
                  </span>
                )}
              </div>

              <h1 className="font-display hextech-gold-text text-3xl font-extrabold tracking-wide sm:text-5xl">
                <EditableText
                  value={data.settings.name}
                  editable={isPreview}
                  onChange={(v) => previewEdit?.onChangeTitle(v)}
                />
              </h1>

              {(data.settings.subtitle || isPreview) && (
                <p className="mt-3 text-sm text-sky-100/80 sm:text-base">
                  <EditableText
                    value={data.settings.subtitle}
                    placeholder="Klikněte pro přidání podtitulku..."
                    editable={isPreview}
                    onChange={(v) => previewEdit?.onChangeSubtitle(v)}
                  />
                </p>
              )}
            </div>

            {/* Summary chips + refresh */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-slate-700/70 bg-slate-950/60 px-4 py-3 text-center">
                <div className="text-2xl font-extrabold text-[#F0E6D2]">
                  {data.teams.length}
                </div>
                <div className="text-[11px] font-semibold tracking-wider text-sky-300/80 uppercase">
                  <EditableText
                    value={texts.stat_teams_label}
                    editable={isPreview}
                    onChange={(v) =>
                      previewEdit?.onChangeText("stat_teams_label", v)
                    }
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-700/70 bg-slate-950/60 px-4 py-3 text-center">
                <div className="text-2xl font-extrabold text-[#F0E6D2]">
                  {totalPlayers}
                </div>
                <div className="text-[11px] font-semibold tracking-wider text-sky-300/80 uppercase">
                  <EditableText
                    value={texts.stat_players_label}
                    editable={isPreview}
                    onChange={(v) =>
                      previewEdit?.onChangeText("stat_players_label", v)
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Live Streamers strip (visible in both modes if any streamer is added) */}
        <StreamersBar
          streamers={data.streamers ?? []}
          texts={texts}
          editable={isPreview}
          onChangeText={previewEdit?.onChangeText}
        />

        {/* MODE 2 (LIVE): Navigation tabs for Bracket vs Teams */}
        {isLive && (
          <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="inline-flex rounded-2xl border border-[#C89B3C]/30 bg-slate-950/70 p-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("bracket")}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-95 ${
                  activeTab === "bracket"
                    ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow-[0_0_18px_-4px_rgba(200,155,60,0.65)]"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Trophy className="h-4 w-4" />
                <EditableText
                  value={texts.tab_bracket}
                  editable={isPreview}
                  onChange={(v) => previewEdit?.onChangeText("tab_bracket", v)}
                />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("teams")}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-95 ${
                  activeTab === "teams"
                    ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow-[0_0_18px_-4px_rgba(200,155,60,0.65)]"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Users className="h-4 w-4" />
                <span>
                  <EditableText
                    value={texts.tab_teams}
                    editable={isPreview}
                    onChange={(v) => previewEdit?.onChangeText("tab_teams", v)}
                  />{" "}
                  ({data.teams.length})
                </span>
              </button>
            </div>

            {activeTab === "bracket" && data.matches.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {liveMatchesCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-500/15 px-3 py-1 font-semibold text-rose-200">
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                    <EditableText
                      value={texts.bracket_live_label}
                      editable={isPreview}
                      onChange={(v) =>
                        previewEdit?.onChangeText("bracket_live_label", v)
                      }
                    />
                    : {liveMatchesCount}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/70 px-3 py-1 font-medium text-slate-300">
                  <Swords className="h-3.5 w-3.5 text-[#C89B3C]" />
                  <EditableText
                    value={texts.bracket_finished_label}
                    editable={isPreview}
                    onChange={(v) =>
                      previewEdit?.onChangeText("bracket_finished_label", v)
                    }
                  />
                  : {finishedMatchesCount} / {data.matches.length}
                </span>
              </div>
            )}
          </div>
        )}

        {/* MAIN CONTENT */}
        <section key={isLive ? activeTab : "pre"} className="animate-tab-enter-delay mt-8">
          {isLive && activeTab === "bracket" ? (
            <BracketView
              matches={data.matches}
              teams={data.teams}
              bracketFormat={data.settings.bracket_format}
              onSelectTeam={(team) => setSelectedTeamId(team.id)}
              texts={texts}
              editable={isPreview}
              onChangeText={previewEdit?.onChangeText}
            />
          ) : (
            <div>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold tracking-wide text-[#F0E6D2] sm:text-2xl">
                    <EditableText
                      value={texts.teams_heading}
                      editable={isPreview}
                      onChange={(v) =>
                        previewEdit?.onChangeText("teams_heading", v)
                      }
                    />
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    {isLockIn ? (
                      <EditableText
                        value={texts.teams_lockin_description}
                        editable={isPreview}
                        multiline
                        onChange={(v) =>
                          previewEdit?.onChangeText("teams_lockin_description", v)
                        }
                      />
                    ) : (
                      <EditableText
                        value={texts.teams_description}
                        editable={isPreview}
                        multiline
                        onChange={(v) =>
                          previewEdit?.onChangeText("teams_description", v)
                        }
                      />
                    )}
                  </p>
                </div>
              </div>

              {data.teams.length === 0 ? (
                <div className="hextech-card rounded-2xl p-12 text-center">
                  <Users className="mx-auto mb-3 h-10 w-10 text-sky-400/60" />
                  <h3 className="font-display text-lg font-bold text-[#F0E6D2]">
                    <EditableText
                      value={texts.teams_empty_title}
                      editable={isPreview}
                      onChange={(v) =>
                        previewEdit?.onChangeText("teams_empty_title", v)
                      }
                    />
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    <EditableText
                      value={texts.teams_empty_description}
                      editable={isPreview}
                      multiline
                      onChange={(v) =>
                        previewEdit?.onChangeText("teams_empty_description", v)
                      }
                    />
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {data.teams.map((team) => (
                    <TeamCard
                      key={team.id}
                      team={team}
                      settings={data.settings}
                      lockIn={isLockIn}
                      texts={texts}
                      editable={isPreview}
                      onChangeText={previewEdit?.onChangeText}
                      onClick={() => {
                        if (!isLockIn) setSelectedTeamId(team.id);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Sponsors & Partners (visible in both modes) */}
        <SponsorsSection
          sponsors={data.sponsors ?? []}
          texts={texts}
          editable={isPreview}
          onChangeText={previewEdit?.onChangeText}
        />

        {/* Clean footer — strictly NO admin links or mentions */}
        <footer className="mt-16 border-t border-slate-800/80 pt-6 text-center text-xs text-slate-500">
          <p className="inline-flex flex-wrap items-center justify-center gap-1.5">
            <Snowflake className="h-3.5 w-3.5 text-sky-400/60" />
            <span>{data.settings.name}</span>
            <span>•</span>
            <EditableText
              value={texts.footer_tagline}
              editable={isPreview}
              onChange={(v) => previewEdit?.onChangeText("footer_tagline", v)}
            />
          </p>
        </footer>
      </main>

      {!isLockIn && (
        <TeamDetailModal
          team={selectedTeam}
          settings={data.settings}
          onClose={() => setSelectedTeamId(null)}
        />
      )}
    </div>
  );
}

function TeamCard({
  team,
  settings,
  lockIn,
  texts,
  editable,
  onChangeText,
  onClick,
}: {
  team: Team;
  settings: TournamentSettings;
  lockIn: boolean;
  texts: PublicTextsMap;
  editable: boolean;
  onChangeText?: (key: keyof PublicTextsMap, value: string) => void;
  onClick: () => void;
}) {
  const playerCount = team.player_count ?? team.players.length;
  const playerCountLabel =
    playerCount === 1
      ? "hráč"
      : playerCount >= 2 && playerCount <= 4
      ? "hráči"
      : "hráčů";

  if (lockIn) {
    return (
      <div className="hextech-card relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 text-left">
        <div
          className="absolute inset-x-0 top-0 h-1 opacity-85"
          style={{ backgroundColor: team.color }}
        />

        <div>
          <div className="flex items-start justify-between gap-3">
            <TeamAvatar team={team} size="md" />
            <span
              className="rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-widest uppercase"
              style={{
                borderColor: `${team.color}65`,
                backgroundColor: `${team.color}18`,
                color: "#E2E8F0",
              }}
            >
              {team.tag}
            </span>
          </div>

          <h3 className="font-display mt-4 truncate text-lg font-bold text-[#F0E6D2]">
            {team.name}
          </h3>

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-200/90">
            <Lock className="h-3 w-3 text-sky-300" />
            <EditableText
              value={texts.team_card_lockin_badge}
              editable={editable}
              onChange={(v) => onChangeText?.("team_card_lockin_badge", v)}
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
            <Users className="h-3.5 w-3.5 text-sky-400" />
            {playerCount} {playerCountLabel}
          </span>
        </div>
      </div>
    );
  }

  const showEloWarnings = settings.show_public_elo_warnings !== false;
  const elo = showEloWarnings ? getTeamEloStatus(team, settings) : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`hextech-card hextech-card-hover group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 text-left ${
        elo?.status === "OVER_CAP"
          ? "!border-rose-500/70 shadow-[0_0_20px_-8px_rgba(244,63,94,0.45)]"
          : elo?.status === "OFFROLE"
          ? "!border-amber-400/70 shadow-[0_0_20px_-8px_rgba(251,191,36,0.4)]"
          : ""
      }`}
    >
      <div
        className="absolute inset-x-0 top-0 h-1 opacity-85"
        style={{ backgroundColor: team.color }}
      />

      <div>
        <div className="flex items-start justify-between gap-3">
          <TeamAvatar team={team} size="md" />
          <span
            className="rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-widest uppercase"
            style={{
              borderColor: `${team.color}65`,
              backgroundColor: `${team.color}18`,
              color: "#E2E8F0",
            }}
          >
            {team.tag}
          </span>
        </div>

        <h3 className="font-display mt-4 truncate text-lg font-bold text-[#F0E6D2] transition group-hover:text-white">
          {team.name}
        </h3>

        {elo?.status === "OVER_CAP" && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-rose-500/55 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-200">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            <EditableText
              value={texts.team_elo_over_cap}
              editable={editable}
              onChange={(v) => onChangeText?.("team_elo_over_cap", v)}
            />
          </div>
        )}

        {elo?.status === "OFFROLE" && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <EditableText
              value={texts.team_elo_offrole}
              editable={editable}
              onChange={(v) => onChangeText?.("team_elo_offrole", v)}
            />
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {team.players.length > 0 ? (
            team.players.slice(0, 6).map((p) => (
              <span
                key={p.id}
                title={`${p.riot_id} (${p.role})`}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/80"
              >
                <RoleIcon role={p.role} className="h-3.5 w-3.5" />
              </span>
            ))
          ) : (
            <span className="text-xs italic text-slate-500">
              <EditableText
                value={texts.team_empty_roster}
                editable={editable}
                onChange={(v) => onChangeText?.("team_empty_roster", v)}
              />
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-slate-300">
          <Users className="h-3.5 w-3.5 text-sky-400" />
          {team.players.length}{" "}
          {team.players.length === 1
            ? "hráč"
            : team.players.length >= 2 && team.players.length <= 4
            ? "hráči"
            : "hráčů"}
        </span>

        <span className="inline-flex items-center gap-0.5 font-semibold text-[#C89B3C] transition group-hover:translate-x-0.5">
          <EditableText
            value={texts.team_card_cta}
            editable={editable}
            onChange={(v) => onChangeText?.("team_card_cta", v)}
          />
          <ChevronRight className="h-4 w-4" />
        </span>
      </div>
    </button>
  );
}
