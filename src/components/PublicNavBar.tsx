import Link from "next/link";
import { BookOpen, Calculator, Info, Snowflake, Trophy } from "lucide-react";

interface PublicNavBarProps {
  active: "home" | "informace" | "pravidla" | "team-checker";
  tournamentName: string;
}

export function PublicNavBar({ active, tournamentName }: PublicNavBarProps) {
  const linkClass = (isActive: boolean) =>
    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 active:scale-95 ${
      isActive
        ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow-[0_0_18px_-4px_rgba(200,155,60,0.65)]"
        : "text-slate-200 hover:bg-white/10 hover:text-white"
    }`;

  return (
    <nav className="hextech-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C89B3C]/35 px-4 py-2.5 sm:px-5">
      <Link
        href="/"
        className="flex items-center gap-2 text-sm font-bold text-[#F0E6D2] transition hover:text-white"
      >
        <Snowflake className="h-4 w-4 text-sky-300" />
        <span className="font-display max-w-[180px] truncate sm:max-w-xs">
          {tournamentName}
        </span>
      </Link>

      <div className="flex flex-wrap items-center gap-1.5">
        <Link href="/" className={linkClass(active === "home")}>
          <Trophy className="h-4 w-4" />
          <span>Turnaj</span>
        </Link>
        <Link href="/informace" className={linkClass(active === "informace")}>
          <Info className="h-4 w-4" />
          <span>Informace</span>
        </Link>
        <Link href="/pravidla" className={linkClass(active === "pravidla")}>
          <BookOpen className="h-4 w-4" />
          <span>Pravidla</span>
        </Link>
        <Link
          href="/team-checker"
          className={linkClass(active === "team-checker")}
        >
          <Calculator className="h-4 w-4" />
          <span>Team Checker</span>
        </Link>
      </div>
    </nav>
  );
}
