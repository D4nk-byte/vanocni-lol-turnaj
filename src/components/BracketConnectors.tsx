"use client";

import { useEffect, useState } from "react";
import type { Match } from "@/lib/types";

interface ConnectorLine {
  key: string;
  d: string;
  isActive: boolean;
  isLoser: boolean;
}

interface BracketConnectorsProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  matches: Match[];
}

export function BracketConnectors({
  containerRef,
  matches,
}: BracketConnectorsProps) {
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const compute = () => {
      const cRect = container.getBoundingClientRect();
      const scrollLeft = container.scrollLeft;
      const scrollTop = container.scrollTop;
      const nextLines: ConnectorLine[] = [];

      const getEl = (id: number) =>
        container.querySelector<HTMLElement>(`[data-match-card="${id}"]`);

      for (const m of matches) {
        const srcEl = getEl(m.id);
        if (!srcEl) continue;
        const sRect = srcEl.getBoundingClientRect();
        const x1 = sRect.right - cRect.left + scrollLeft;
        const y1 = sRect.top + sRect.height / 2 - cRect.top + scrollTop;

        if (m.next_match_id) {
          const dstEl = getEl(m.next_match_id);
          if (dstEl) {
            const dRect = dstEl.getBoundingClientRect();
            const x2 = dRect.left - cRect.left + scrollLeft;
            const slotOffset =
              m.next_match_slot === 1
                ? dRect.height * 0.36
                : m.next_match_slot === 2
                ? dRect.height * 0.72
                : dRect.height * 0.5;
            const y2 = dRect.top + slotOffset - cRect.top + scrollTop;
            const midX = x1 + (x2 - x1) * 0.5;
            const d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
            nextLines.push({
              key: `w-${m.id}-${m.next_match_id}`,
              d,
              isActive: m.winner_id !== null,
              isLoser: false,
            });
          }
        }

        if (m.loser_next_match_id) {
          const dstEl = getEl(m.loser_next_match_id);
          if (dstEl) {
            const dRect = dstEl.getBoundingClientRect();
            const x2 = dRect.left - cRect.left + scrollLeft;
            const y2 = dRect.top + dRect.height * 0.5 - cRect.top + scrollTop;
            const midX = x1 + (x2 - x1) * 0.5;
            const d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
            nextLines.push({
              key: `l-${m.id}-${m.loser_next_match_id}`,
              d,
              isActive: false,
              isLoser: true,
            });
          }
        }
      }

      setSize({
        width: container.scrollWidth,
        height: container.scrollHeight,
      });
      setLines(nextLines);
    };

    compute();
    const ro = new ResizeObserver(() => compute());
    ro.observe(container);
    window.addEventListener("resize", compute);
    const raf = requestAnimationFrame(compute);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", compute);
    };
  }, [containerRef, matches]);

  if (lines.length === 0) return null;

  return (
    <svg
      aria-hidden="true"
      width={size.width}
      height={size.height}
      className="pointer-events-none absolute top-0 left-0 z-0 overflow-visible"
    >
      {lines.map((line) => (
        <path
          key={line.key}
          d={line.d}
          fill="none"
          stroke={
            line.isLoser
              ? "rgba(251, 191, 36, 0.35)"
              : line.isActive
              ? "rgba(200, 155, 60, 0.85)"
              : "rgba(125, 211, 252, 0.35)"
          }
          strokeWidth={line.isActive ? 2.5 : 1.75}
          strokeDasharray={line.isLoser ? "5 5" : undefined}
        />
      ))}
    </svg>
  );
}
