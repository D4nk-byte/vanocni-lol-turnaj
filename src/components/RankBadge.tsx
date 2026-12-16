import type { PlayerRank } from "@/lib/types";
import { RANK_MAP } from "@/lib/constants";

interface RankBadgeProps {
  rank: PlayerRank;
  compact?: boolean;
}

export function RankBadge({ rank, compact = false }: RankBadgeProps) {
  const raw = rank as string;
  const normalized: PlayerRank =
    raw === "DIAMOND"
      ? "DIAMOND_4_3"
      : raw === "MASTER"
      ? "MASTER_0_99"
      : rank;
  const meta = RANK_MAP[normalized] ?? RANK_MAP.UNRANKED;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${
        meta.bgClass
      } ${meta.textClass} ${meta.borderClass} ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{
          backgroundColor: meta.dotColor,
          boxShadow: `0 0 8px ${meta.dotColor}`,
        }}
      />
      <span>{meta.label}</span>
    </span>
  );
}
