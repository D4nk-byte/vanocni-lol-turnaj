import React from "react";
import { AlertCircle, AlertTriangle, Sparkles } from "lucide-react";
import type { PlayerRank, PlayerRole, TournamentSettings } from "@/lib/types";
import {
  DEFAULT_RANK_POINTS,
  formatPoints,
  PLAYER_RANKS,
  PLAYER_ROLES,
} from "@/lib/constants";
import { RankBadge } from "./RankBadge";
import { RoleIcon } from "./RoleIcon";

const VALID_RANK_SET = new Set<string>(PLAYER_RANKS.map((r) => r.value));
const VALID_ROLE_SET = new Set<string>(PLAYER_ROLES.map((r) => r.value));

interface RichContentProps {
  content: string;
  settings?: Pick<
    TournamentSettings,
    | "rank_points"
    | "elo_offrole_threshold"
    | "elo_max_threshold"
    | "elo_current_weight"
    | "elo_peak_years"
    | "elo_flex_weight"
  >;
}

/**
 * Safe, pure-React renderer for structured admin-edited tournament content.
 * Supports: #, ##, ### headings, bullet lists (- / *), numbered lists (1.),
 * callout quotes (>), horizontal rules (---), **bold**, *italic*, [label](https://url),
 * inline rank badges [rank:Diamond], inline role icons [role:TOP],
 * live settings shortcodes ([limit], [offrole], [vaha_aktualni], [vaha_peak],
 * [peak_roky], [vaha_flex], [body:Diamond]), and automatic Elo scoring table [bodovani].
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

    // Redesigned Hextech Elo Scoring Table shortcode: [bodovani]
    if (/^\[bodovani\]$/i.test(trimmed)) {
      const rp = settings?.rank_points ?? DEFAULT_RANK_POINTS;
      const offrole = settings?.elo_offrole_threshold ?? 25;
      const max = settings?.elo_max_threshold ?? 28;
      const safeOffrole = Math.min(offrole, max);
      const safeMax = Math.max(offrole, max);

      // Compute a visually balanced bar scale (ignore extreme outlier values like 999 for visual bar proportion)
      const allVals = PLAYER_RANKS.map(
        (r) => rp[r.value] ?? DEFAULT_RANK_POINTS[r.value]
      );
      const normalVals = allVals.filter((v) => v <= 35);
      const barCap = Math.max(10, ...normalVals);

      blocks.push(
        <div
          key={`scoring-${i}`}
          className="my-6 overflow-hidden rounded-2xl border border-[#C89B3C]/40 bg-gradient-to-b from-slate-900/90 to-slate-950/95 shadow-2xl"
        >
          {/* Top gold frost accent line */}
          <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-[#C89B3C] to-rose-500" />

          {/* Header */}
          <div className="border-b border-slate-800/90 px-5 py-4">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-sky-300/80 uppercase">
              <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" />
              <span>Elo systém turnaje</span>
            </div>
            <h3 className="font-display hextech-gold-text mt-1 text-lg font-extrabold tracking-wide sm:text-xl">
              Bodové ohodnocení ranků &amp; limity
            </h3>

            {/* 2 Threshold Highlight Cards */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-amber-200">
                      Offrole hranice
                    </div>
                    <div className="text-[11px] text-amber-100/70">
                      Nad tento počet bodů tým hraje offrole
                    </div>
                  </div>
                </div>
                <span className="shrink-0 whitespace-nowrap text-base font-extrabold tabular-nums text-amber-300">
                  {formatPoints(safeOffrole)} b.
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/45 bg-rose-500/10 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300">
                    <AlertCircle className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-rose-200">
                      Maximální limit týmu
                    </div>
                    <div className="text-[11px] text-rose-100/70">
                      Nad tento limit je elo týmu příliš vysoké
                    </div>
                  </div>
                </div>
                <span className="shrink-0 whitespace-nowrap text-base font-extrabold tabular-nums text-rose-300">
                  {formatPoints(safeMax)} b.
                </span>
              </div>
            </div>
          </div>

          {/* Clean Tier List Rows (responsive 1-col / 2-col, never overflows) */}
          <div className="grid grid-cols-1 gap-2 p-4 md:grid-cols-2">
            {PLAYER_RANKS.map((r) => {
              const pts = rp[r.value] ?? DEFAULT_RANK_POINTS[r.value];
              const pct =
                pts <= 0 ? 0 : Math.min(100, Math.max(8, (pts / barCap) * 100));

              return (
                <div
                  key={r.value}
                  className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/70 px-3.5 py-2.5 transition hover:border-[#C89B3C]/45"
                >
                  {/* Left color accent */}
                  <div
                    className="absolute inset-y-0 left-0 w-1"
                    style={{ backgroundColor: r.dotColor }}
                  />

                  <div className="flex min-w-0 flex-1 items-center gap-3 pl-1">
                    <div className="shrink-0">
                      <RankBadge rank={r.value} />
                    </div>

                    {/* Visual strength bar */}
                    <div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800/90 sm:block">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: r.dotColor,
                          boxShadow: `0 0 8px ${r.dotColor}80`,
                        }}
                      />
                    </div>
                  </div>

                  <span className="shrink-0 whitespace-nowrap rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#F0E6D2]">
                    {formatPoints(pts)} b.
                  </span>
                </div>
              );
            })}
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

    // Markdown pipe table (| Col 1 | Col 2 |)
    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim()) &&
      lines[i + 1].includes("-")
    ) {
      const parseRow = (line: string): string[] => {
        const cleaned = line.trim().replace(/^\|/, "").replace(/\|$/, "");
        return cleaned.split("|").map((cell) => cell.trim());
      };

      const headers = parseRow(trimmed);
      const alignments = parseRow(lines[i + 1]).map((sep) => {
        const s = sep.trim();
        if (s.startsWith(":") && s.endsWith(":")) return "center";
        if (s.endsWith(":")) return "right";
        return "left";
      });

      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        bodyRows.push(parseRow(lines[i]));
        i++;
      }

      const hasHeaderText = headers.some((h) => h.trim().length > 0);

      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-5 overflow-hidden rounded-2xl border border-[#C89B3C]/35 bg-gradient-to-b from-slate-900/90 to-slate-950/95 shadow-xl"
        >
          <div className="h-0.5 w-full bg-gradient-to-r from-sky-400 via-[#C89B3C] to-rose-500" />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              {hasHeaderText && (
                <thead>
                  <tr className="border-b border-[#C89B3C]/25 bg-slate-900/90 text-xs font-bold tracking-wider text-[#F0E6D2] uppercase">
                    {headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className={`px-4 py-3 ${
                          alignments[hIdx] === "right"
                            ? "text-right"
                            : alignments[hIdx] === "center"
                            ? "text-center"
                            : "text-left"
                        }`}
                      >
                        {renderInline(h, settings)}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody className="divide-y divide-slate-800/80">
                {bodyRows.map((row, rIdx) => {
                  const isBannedRow = row.some(
                    (c) => c.trim().toLowerCase() === "zákaz účasti"
                  );
                  return (
                    <tr
                      key={rIdx}
                      className={`transition ${
                        isBannedRow
                          ? "bg-rose-950/25 hover:bg-rose-950/40"
                          : "hover:bg-slate-800/45"
                      }`}
                    >
                      {headers.map((_, cIdx) => {
                        const cell = row[cIdx] ?? "";
                        const isBanCell =
                          cell.trim().toLowerCase() === "zákaz účasti";
                        return (
                          <td
                            key={cIdx}
                            className={`px-4 py-2.5 text-slate-200 ${
                              alignments[cIdx] === "right"
                                ? "text-right tabular-nums"
                                : alignments[cIdx] === "center"
                                ? "text-center"
                                : "text-left"
                            }`}
                          >
                            {isBanCell ? (
                              <span className="inline-flex items-center rounded-lg border border-rose-500/50 bg-rose-500/15 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-rose-300 uppercase">
                                Zákaz účasti
                              </span>
                            ) : (
                              renderInline(cell, settings)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
      continue;
    }

    // Headings
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className="font-display mt-6 mb-2 text-base font-bold text-sky-200 sm:text-lg"
        >
          {renderInline(trimmed.slice(4), settings)}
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
          {renderInline(trimmed.slice(3), settings)}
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
          {renderInline(trimmed.slice(2), settings)}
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
              {renderInline(ql, settings)}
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
            <li key={idx}>{renderInline(item, settings)}</li>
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
            <li key={idx}>{renderInline(item, settings)}</li>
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
      !lines[i].trim().startsWith("|") &&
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
            {renderInline(pl, settings)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
}

function resolveRankAlias(raw: string): PlayerRank | null {
  const key = raw.trim().toUpperCase();
  if (VALID_RANK_SET.has(key)) return key as PlayerRank;
  if (
    key === "DIAMOND" ||
    key === "DIA" ||
    key === "DIA34" ||
    key === "DIA43" ||
    key === "DIAMOND34" ||
    key === "DIAMOND43" ||
    key === "DIAMOND_3_4"
  ) {
    return "DIAMOND_4_3";
  }
  if (
    key === "DIA12" ||
    key === "DIA21" ||
    key === "DIAMOND12" ||
    key === "DIAMOND21" ||
    key === "DIAMOND_1_2"
  ) {
    return "DIAMOND_2_1";
  }
  if (key === "MASTER" || key === "MASTER0" || key === "MASTER0_99" || key === "M0") {
    return "MASTER_0_99";
  }
  if (key === "MASTER100" || key === "MASTER100_299" || key === "M100") {
    return "MASTER_100_299";
  }
  if (key === "MASTER300" || key === "MASTER300_499" || key === "M300") {
    return "MASTER_300_499";
  }
  return null;
}

function resolveDynamicVars(
  text: string,
  settings?: RichContentProps["settings"]
): string {
  const rp = settings?.rank_points ?? DEFAULT_RANK_POINTS;
  const offrole = settings?.elo_offrole_threshold ?? 25;
  const max = settings?.elo_max_threshold ?? 28;
  const safeOffrole = Math.min(offrole, max);
  const safeMax = Math.max(offrole, max);
  const currentWeight = settings?.elo_current_weight ?? 60;
  const peakWeight = Math.max(0, 100 - currentWeight);
  const peakYears = settings?.elo_peak_years ?? 2;
  const flexWeight = settings?.elo_flex_weight ?? 100;

  return text.replace(
    /\[(limit|elo_max|offrole|elo_offrole|vaha_aktualni|vaha_peak|peak_roky|vaha_flex|body:([a-zA-Z0-9_]+))\]/gi,
    (full, key: string, rankArg?: string) => {
      const lower = key.toLowerCase();
      if (lower === "limit" || lower === "elo_max") {
        return formatPoints(safeMax);
      }
      if (lower === "offrole" || lower === "elo_offrole") {
        return formatPoints(safeOffrole);
      }
      if (lower === "vaha_aktualni") {
        return `${Math.round(currentWeight)}`;
      }
      if (lower === "vaha_peak") {
        return `${Math.round(peakWeight)}`;
      }
      if (lower === "peak_roky") {
        return `${Math.round(peakYears)}`;
      }
      if (lower === "vaha_flex") {
        return `${Math.round(flexWeight)}`;
      }
      if (rankArg) {
        const rankKey = resolveRankAlias(rankArg);
        if (rankKey) {
          const pts = rp[rankKey] ?? DEFAULT_RANK_POINTS[rankKey];
          return formatPoints(pts);
        }
      }
      return full;
    }
  );
}

function renderInline(
  rawText: string,
  settings?: RichContentProps["settings"]
): React.ReactNode[] {
  const text = resolveDynamicVars(rawText, settings);
  // Tokenize [rank:Name], [role:Name], [label](https://url), **bold**, and *italic*
  const regex =
    /(\[rank:([a-zA-Z0-9_]+)\]|\[role:([a-zA-Z]+)\]|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*)/gi;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    if (match[2]) {
      const rankKey = resolveRankAlias(match[2]);
      if (rankKey) {
        parts.push(
          <span
            key={`rk-${keyIdx++}`}
            className="mx-0.5 inline-block align-middle"
          >
            <RankBadge rank={rankKey} compact />
          </span>
        );
      } else {
        parts.push(match[0]);
      }
    } else if (match[3]) {
      const roleKey = match[3].toUpperCase();
      if (VALID_ROLE_SET.has(roleKey)) {
        parts.push(
          <span
            key={`rl-${keyIdx++}`}
            className="mx-0.5 inline-flex items-center rounded-md border border-[#C89B3C]/35 bg-slate-900/80 px-2 py-0.5 align-middle"
          >
            <RoleIcon role={roleKey as PlayerRole} className="h-3.5 w-3.5" showLabel />
          </span>
        );
      } else {
        parts.push(match[0]);
      }
    } else if (match[4] && match[5]) {
      parts.push(
        <a
          key={`lnk-${keyIdx++}`}
          href={match[5]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-sky-300 underline decoration-sky-400/50 underline-offset-2 transition hover:text-sky-200"
        >
          {match[4]}
        </a>
      );
    } else if (match[6]) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-bold text-[#F0E6D2]">
          {match[6]}
        </strong>
      );
    } else if (match[7]) {
      parts.push(
        <em key={`i-${keyIdx++}`} className="italic text-sky-100/90">
          {match[7]}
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
