import type { PlayerRole } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/constants";

interface RoleIconProps {
  role: PlayerRole;
  className?: string;
  showLabel?: boolean;
}

/**
 * Authentic League of Legends position icons (Top, Jungle, Mid, ADC/Bot, Support, Sub/Fill)
 */
export function RoleIcon({
  role,
  className = "w-4 h-4",
  showLabel = false,
}: RoleIconProps) {
  const icon = (() => {
    switch (role) {
      case "TOP":
        return (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className={className}
            aria-hidden="true"
          >
            {/* Active top-left lane L-bracket */}
            <path d="M4 4h20.5l-4.2 4.2H8.2v12.1L4 24.5V4z" fill="currentColor" />
            {/* Inactive bottom-right corner */}
            <path
              d="M28 28H7.5l4.2-4.2h12.1V11.7L28 7.5V28z"
              fill="currentColor"
              opacity="0.28"
            />
            {/* Center square */}
            <rect
              x="13"
              y="13"
              width="6"
              height="6"
              fill="currentColor"
              opacity="0.35"
            />
          </svg>
        );
      case "JUNGLE":
        return (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className={className}
            aria-hidden="true"
          >
            {/* Tall central jungle blade */}
            <path
              d="M16 3.5c-2.8 4.4-4 9.1-2.8 14.8.7 3.1 2 5.9 2.8 7.7.8-1.8 2.1-4.6 2.8-7.7 1.2-5.7 0-10.4-2.8-14.8z"
              fill="currentColor"
            />
            {/* Left curved jungle leaf */}
            <path
              d="M14.3 27.5c-4.7-2.6-7.7-7.8-8.5-15.1 2.7 2.2 4.8 4.9 6.2 8.2.9 2.2 1.7 4.6 2.3 6.9z"
              fill="currentColor"
            />
            {/* Right curved jungle leaf */}
            <path
              d="M17.7 27.5c4.7-2.6 7.7-7.8 8.5-15.1-2.7 2.2-4.8 4.9-6.2 8.2-.9 2.2-1.7 4.6-2.3 6.9z"
              fill="currentColor"
            />
            {/* Small side accent leaves */}
            <path
              d="M9.6 27.2c-2.2-1.2-4-3.3-5.1-6.2 1.8.8 3.3 2.1 4.4 3.8.4.7.6 1.5.7 2.4z"
              fill="currentColor"
              opacity="0.85"
            />
            <path
              d="M22.4 27.2c2.2-1.2 4-3.3 5.1-6.2-1.8.8-3.3 2.1-4.4 3.8-.4.7-.6 1.5-.7 2.4z"
              fill="currentColor"
              opacity="0.85"
            />
          </svg>
        );
      case "MID":
        return (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className={className}
            aria-hidden="true"
          >
            {/* Active diagonal mid lane bar */}
            <path
              d="M4 24.2L24.2 4H28v3.8L7.8 28H4v-3.8z"
              fill="currentColor"
            />
            {/* Inactive top-left corner */}
            <path
              d="M4 4h12.5l-4.2 4.2H8.2v4.1L4 16.5V4z"
              fill="currentColor"
              opacity="0.28"
            />
            {/* Inactive bottom-right corner */}
            <path
              d="M28 28H15.5l4.2-4.2h4.1v-4.1L28 15.5V28z"
              fill="currentColor"
              opacity="0.28"
            />
          </svg>
        );
      case "ADC":
        return (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className={className}
            aria-hidden="true"
          >
            {/* Active bottom-right lane L-bracket */}
            <path
              d="M28 28H7.5l4.2-4.2h12.1V11.7L28 7.5V28z"
              fill="currentColor"
            />
            {/* Inactive top-left corner */}
            <path
              d="M4 4h20.5l-4.2 4.2H8.2v12.1L4 24.5V4z"
              fill="currentColor"
              opacity="0.28"
            />
            {/* Center square */}
            <rect
              x="13"
              y="13"
              width="6"
              height="6"
              fill="currentColor"
              opacity="0.35"
            />
          </svg>
        );
      case "SUPPORT":
        return (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className={className}
            aria-hidden="true"
          >
            {/* Top crest diamond */}
            <path d="M16 4.5l3.2 4.2L16 12l-3.2-3.3L16 4.5z" fill="currentColor" />
            {/* Left wing */}
            <path
              d="M2.5 11.2l9.5 1.1 2 4.8-6.4-1.1-5.1-4.8z"
              fill="currentColor"
            />
            {/* Right wing */}
            <path
              d="M29.5 11.2L20 12.3l-2 4.8 6.4-1.1 5.1-4.8z"
              fill="currentColor"
            />
            {/* Lower tapered staff/tail */}
            <path
              d="M16 13.8l3.2 4.4L16 28l-3.2-9.8 3.2-4.4z"
              fill="currentColor"
            />
          </svg>
        );
      case "SUB":
      default:
        return (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className={className}
            aria-hidden="true"
          >
            {/* LoL Fill/Sub 4-directional compass */}
            <path
              d="M16 3l3.6 6.2h-7.2L16 3zm0 26l-3.6-6.2h7.2L16 29zM3 16l6.2-3.6v7.2L3 16zm26 0l-6.2 3.6v-7.2L29 16z"
              fill="currentColor"
              opacity="0.85"
            />
            <rect
              x="12.5"
              y="12.5"
              width="7"
              height="7"
              transform="rotate(45 16 16)"
              fill="currentColor"
            />
          </svg>
        );
    }
  })();

  if (!showLabel) {
    return (
      <span
        className="inline-flex items-center justify-center text-[#C89B3C]"
        title={ROLE_LABELS[role]}
      >
        {icon}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
      <span className="text-[#C89B3C]">{icon}</span>
      <span>{ROLE_LABELS[role]}</span>
    </span>
  );
}
