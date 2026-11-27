import React from "react";
import type { PlayerRank, TournamentSettings } from "@/lib/types";
import {
  DEFAULT_RANK_POINTS,
  formatPoints,
  PLAYER_RANKS,
} from "@/lib/constants";
import { RankBadge } from "./RankBadge";

const VALID_RANK_SET = new Set<string>(PLAYER_RANKS.map((r) => r.value));

interface RichContentProps {
  content: string;
  settings?: Pick<
    TournamentSettings,
    "rank_points" | "elo_offrole_threshold" | "elo_max_threshold"
  >;
}

/**
 * Safe, pure-React renderer for structured admin-edited tournament content.
 * Supports: #, ##, ### headings, bullet lists (- / *), numbered lists (1.),
 * callout quotes (>), horizontal rules (---), **bold**, *italic*, [label](https://url),
 * inline rank badges [rank:Diamond], and automatic scoring table [bodovani].
 */
export function RichContent({ content, settings }: RichContentProps) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Automatic live rank scoring table shortcode: [bodovani]
    if (/^\[bodovani\]$/i.test(trimmed)) {
      const rp = settings?.rank_points ?? DEFAULT_RANK_POINTS;
      const offrole = settings?.elo_offrole_threshold ?? 25;
      const max = settings?.elo_max_threshold ?? 28;
      blocks.push(
        <div
          key={`scoring-${i}`}
          className="my-5 rounded-2xl border border-[#C89B3C]/35 bg-slate-950/65 p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <span className="font-display text-sm font-bold tracking-wider text-[#F0E6D2] uppercase">
              Bodové ohodnocení ranků
            </span>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-200">
                Offrole od: {formatPoints(Math.min(offrole, max))} b.
              </span>
              <span className="rounded-full border border-rose-500/55 bg-rose-500/15 px-2.5 py-0.5 font-semibold text-rose-200">
                Max limit: {formatPoints(Math.max(offrole, max))} b.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(185px,1fr))] gap-2.5">
            {PLAYER_RANKS.map((r) => (
              <div
                key={r.value}
                className="flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2"
              >
                <RankBadge rank={r.value} compact />
                <span className="shrink-0 whitespace-nowrap text-xs font-extrabold tabular-nums text-[#F0E6D2]">
                  {formatPoints(rp[r.value] ?? DEFAULT_RANK_POINTS[r.value])} b.
                </span>
              </div>
            ))}
          </div>
        </div>
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push(
        <hr key={`hr-${i}`} className="my-6 border-t border-[#C89B3C]/25" />
      );
      i++;
      continue;
    }

    // Headings
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className="font-display mt-6 mb-2 text-base font-bold text-sky-200 sm:text-lg"
        >
          {renderInline(trimmed.slice(4))}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="font-display mt-7 mb-3 border-b border-[#C89B3C]/25 pb-1.5 text-lg font-bold tracking-wide text-[#F0E6D2] sm:text-xl"
        >
          {renderInline(trimmed.slice(3))}
        </h2>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h2
          key={`h1-${i}`}
          className="font-display hextech-gold-text mt-7 mb-3 text-xl font-extrabold tracking-wide sm:text-2xl"
        >
          {renderInline(trimmed.slice(2))}
        </h2>
      );
      i++;
      continue;
    }

    // Callout / Blockquote
    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-4 rounded-xl border-l-4 border-[#C89B3C] bg-[#C89B3C]/10 px-4 py-3 text-sm leading-relaxed text-amber-100/95"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx} className={idx > 0 ? "mt-1.5" : ""}>
              {renderInline(ql)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="my-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-200 marker:text-[#C89B3C]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-200 marker:font-bold marker:text-[#C89B3C]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith("> ") &&
      !/^\[bodovani\]$/i.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^[-*_]{3,}$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p
        key={`p-${i}`}
        className="my-3 text-sm leading-relaxed text-slate-200 sm:text-[15px]"
      >
        {paraLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
}

function renderInline(text: string): React.ReactNode[] {
  // Tokenize [rank:Name], [label](https://url), **bold**, and *italic*
  const regex =
    /(\[rank:([a-zA-Z]+)\]|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*)/gi;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    if (match[2]) {
      const rankKey = match[2].toUpperCase();
      if (VALID_RANK_SET.has(rankKey)) {
        parts.push(
          <span key={`rk-${keyIdx++}`} className="mx-0.5 inline-block align-middle">
            <RankBadge rank={rankKey as PlayerRank} compact />
          </span>
        );
      } else {
        parts.push(match[0]);
      }
    } else if (match[3] && match[4]) {
      parts.push(
        <a
          key={`lnk-${keyIdx++}`}
          href={match[4]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-sky-300 underline decoration-sky-400/50 underline-offset-2 transition hover:text-sky-200"
        >
          {match[3]}
        </a>
      );
    } else if (match[5]) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-bold text-[#F0E6D2]">
          {match[5]}
        </strong>
      );
    } else if (match[6]) {
      parts.push(
        <em key={`i-${keyIdx++}`} className="italic text-sky-100/90">
          {match[6]}
        </em>
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}
