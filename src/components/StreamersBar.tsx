import { ExternalLink, Radio, Tv } from "lucide-react";
import type { PublicTextsMap, Streamer, StreamPlatform } from "@/lib/types";
import { DEFAULT_PUBLIC_TEXTS } from "@/lib/constants";
import { EditableText } from "./EditableText";

interface StreamersBarProps {
  streamers: Streamer[];
  texts?: PublicTextsMap;
  editable?: boolean;
  onChangeText?: (key: keyof PublicTextsMap, value: string) => void;
}

const PLATFORM_STYLE: Record<
  StreamPlatform,
  { label: string; badgeClass: string; ringClass: string }
> = {
  TWITCH: {
    label: "Twitch",
    badgeClass: "bg-purple-500/20 text-purple-200 border-purple-400/50",
    ringClass: "hover:border-purple-400/80",
  },
  YOUTUBE: {
    label: "YouTube",
    badgeClass: "bg-red-500/20 text-red-200 border-red-400/50",
    ringClass: "hover:border-red-400/80",
  },
  KICK: {
    label: "Kick",
    badgeClass: "bg-emerald-500/20 text-emerald-200 border-emerald-400/50",
    ringClass: "hover:border-emerald-400/80",
  },
  OTHER: {
    label: "Stream",
    badgeClass: "bg-sky-500/20 text-sky-200 border-sky-400/50",
    ringClass: "hover:border-sky-400/80",
  },
};

export function StreamersBar({
  streamers,
  texts = DEFAULT_PUBLIC_TEXTS,
  editable = false,
  onChangeText,
}: StreamersBarProps) {
  if (!streamers || streamers.length === 0) return null;

  const liveStreamers = streamers.filter((s) => s.is_live);
  const offlineStreamers = streamers.filter((s) => !s.is_live);

  return (
    <section className="mt-6">
      <div className="hextech-card rounded-2xl border border-[#C89B3C]/35 p-4 sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {liveStreamers.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/60 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-rose-200 uppercase">
                <Radio className="h-3.5 w-3.5 animate-pulse text-rose-400" />
                <EditableText
                  value={texts.streamers_live_badge}
                  editable={editable}
                  onChange={(v) => onChangeText?.("streamers_live_badge", v)}
                />{" "}
                ({liveStreamers.length})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                <Tv className="h-3.5 w-3.5 text-sky-400" />
                <EditableText
                  value={texts.streamers_offline_badge}
                  editable={editable}
                  onChange={(v) => onChangeText?.("streamers_offline_badge", v)}
                />
              </span>
            )}
            <span className="text-xs text-slate-400">
              <EditableText
                value={texts.streamers_hint}
                editable={editable}
                onChange={(v) => onChangeText?.("streamers_hint", v)}
              />
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {liveStreamers.map((streamer) => {
            const pStyle = PLATFORM_STYLE[streamer.platform] ?? PLATFORM_STYLE.OTHER;
            return (
              <a
                key={streamer.id}
                href={streamer.stream_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={editable ? (e) => e.preventDefault() : undefined}
                className={`group flex items-center justify-between gap-3 rounded-xl border border-rose-500/45 bg-gradient-to-r from-rose-500/15 via-slate-900/85 to-slate-900/85 p-3 transition hover:-translate-y-0.5 hover:shadow-[0_0_20px_-6px_rgba(244,63,94,0.55)] ${pStyle.ringClass}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative shrink-0">
                    {streamer.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={streamer.avatar_url}
                        alt={streamer.name}
                        className="h-10 w-10 rounded-xl border border-rose-400/60 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-400/50 bg-slate-950 text-rose-300">
                        <Tv className="h-5 w-5" />
                      </div>
                    )}
                    <span className="absolute -right-1 -bottom-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-950">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-white">
                        {streamer.name}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${pStyle.badgeClass}`}
                      >
                        {pStyle.label}
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-300">
                      {streamer.description || "Živý přenos turnaje"}
                    </p>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-xs font-bold text-rose-200 transition group-hover:bg-rose-500 group-hover:text-white">
                  <EditableText
                    value={texts.streamers_watch_cta}
                    editable={editable}
                    onChange={(v) => onChangeText?.("streamers_watch_cta", v)}
                  />
                  <ExternalLink className="h-3.5 w-3.5" />
                </span>
              </a>
            );
          })}

          {offlineStreamers.map((streamer) => {
            const pStyle = PLATFORM_STYLE[streamer.platform] ?? PLATFORM_STYLE.OTHER;
            return (
              <a
                key={streamer.id}
                href={streamer.stream_url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 opacity-75 transition hover:border-slate-600 hover:opacity-100"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {streamer.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={streamer.avatar_url}
                      alt={streamer.name}
                      className="h-9 w-9 shrink-0 rounded-xl border border-slate-700 object-cover grayscale group-hover:grayscale-0"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400">
                      <Tv className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-200">
                        {streamer.name}
                      </span>
                      <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 uppercase">
                        Offline
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-400">
                      {streamer.description || pStyle.label}
                    </p>
                  </div>
                </div>

                <ExternalLink className="h-4 w-4 shrink-0 text-slate-500 group-hover:text-sky-300" />
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
