"use client";

import Link from "next/link";
import { BookOpen, Calculator, Info, Snowflake, Trophy } from "lucide-react";
import type { PublicTextsMap } from "@/lib/types";
import { DEFAULT_PUBLIC_TEXTS } from "@/lib/constants";
import { EditableText } from "./EditableText";

interface PublicNavBarProps {
  active: "home" | "informace" | "pravidla" | "team-checker";
  tournamentName: string;
  texts?: Partial<PublicTextsMap>;
  editable?: boolean;
  onChangeText?: (key: keyof PublicTextsMap, value: string) => void;
}

export function PublicNavBar({
  active,
  tournamentName,
  texts,
  editable = false,
  onChangeText,
}: PublicNavBarProps) {
  const mergedTexts: PublicTextsMap = {
    ...DEFAULT_PUBLIC_TEXTS,
    ...(texts ?? {}),
  };

  const linkClass = (isActive: boolean) =>
    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 active:scale-95 ${
      isActive
        ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow-[0_0_18px_-4px_rgba(200,155,60,0.65)]"
        : "text-slate-200 hover:bg-white/10 hover:text-white"
    }`;

  const navItems: {
    key: PublicNavBarProps["active"];
    href: string;
    textKey: "nav_home" | "nav_informace" | "nav_pravidla" | "nav_team_checker";
    icon: React.ReactNode;
  }[] = [
    {
      key: "home",
      href: "/",
      textKey: "nav_home",
      icon: <Trophy className="h-4 w-4" />,
    },
    {
      key: "informace",
      href: "/informace",
      textKey: "nav_informace",
      icon: <Info className="h-4 w-4" />,
    },
    {
      key: "pravidla",
      href: "/pravidla",
      textKey: "nav_pravidla",
      icon: <BookOpen className="h-4 w-4" />,
    },
    {
      key: "team-checker",
      href: "/team-checker",
      textKey: "nav_team_checker",
      icon: <Calculator className="h-4 w-4" />,
    },
  ];

  return (
    <nav className="hextech-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C89B3C]/35 px-4 py-2.5 sm:px-5">
      {editable ? (
        <span className="flex items-center gap-2 text-sm font-bold text-[#F0E6D2]">
          <Snowflake className="h-4 w-4 text-sky-300" />
          <span className="font-display max-w-[180px] truncate sm:max-w-xs">
            {tournamentName}
          </span>
        </span>
      ) : (
        <Link
          href="/"
          className="flex items-center gap-2 text-sm font-bold text-[#F0E6D2] transition hover:text-white"
        >
          <Snowflake className="h-4 w-4 text-sky-300" />
          <span className="font-display max-w-[180px] truncate sm:max-w-xs">
            {tournamentName}
          </span>
        </Link>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {navItems.map((item) =>
          editable ? (
            <span key={item.key} className={linkClass(active === item.key)}>
              {item.icon}
              <EditableText
                value={mergedTexts[item.textKey]}
                editable
                onChange={(v) => onChangeText?.(item.textKey, v)}
              />
            </span>
          ) : (
            <Link
              key={item.key}
              href={item.href}
              className={linkClass(active === item.key)}
            >
              {item.icon}
              <span>{mergedTexts[item.textKey]}</span>
            </Link>
          )
        )}
      </div>
    </nav>
  );
}
