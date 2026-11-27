import type { Team } from "@/lib/types";

interface TeamAvatarProps {
  team: Pick<Team, "name" | "tag" | "color" | "logo_url">;
  size?: "sm" | "md" | "lg";
}

export function TeamAvatar({ team, size = "md" }: TeamAvatarProps) {
  const sizeClasses = {
    sm: "h-8 w-8 text-[10px]",
    md: "h-12 w-12 text-xs",
    lg: "h-16 w-16 text-sm",
  }[size];

  if (team.logo_url) {
    return (
      <div
        className={`${sizeClasses} relative shrink-0 overflow-hidden rounded-xl border border-amber-400/35 bg-slate-900/90 shadow-inner`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={team.logo_url}
          alt={team.name}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} relative flex shrink-0 items-center justify-center rounded-xl border font-bold tracking-wider text-white shadow-inner`}
      style={{
        borderColor: `${team.color}88`,
        background: `linear-gradient(135deg, ${team.color}38 0%, rgba(9,20,40,0.92) 100%)`,
        boxShadow: `0 0 18px -6px ${team.color}90`,
      }}
    >
      <span className="drop-shadow-sm">{team.tag.slice(0, 4)}</span>
    </div>
  );
}
