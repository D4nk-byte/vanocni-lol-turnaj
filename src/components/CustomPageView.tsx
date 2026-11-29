import { BookOpen, Clock, Info, Snowflake } from "lucide-react";
import type { CustomPage, TournamentSettings } from "@/lib/types";
import { WinterSkinBackground } from "./WinterSkinBackground";
import { PublicNavBar } from "./PublicNavBar";
import { RichContent } from "./RichContent";

interface CustomPageViewProps {
  page: CustomPage;
  settings: TournamentSettings;
}

function formatCzechDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("cs-CZ", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/Prague",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function CustomPageView({ page, settings }: CustomPageViewProps) {
  const isRules = page.slug === "pravidla";

  return (
    <div className="relative min-h-screen">
      <WinterSkinBackground />

      <main className="relative z-10 mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <PublicNavBar
          active={page.slug}
          tournamentName={settings.name}
          texts={settings.custom_texts}
        />

        {/* Page Header */}
        <header
          key={`hdr-${page.slug}`}
          className="hextech-card animate-tab-enter relative overflow-hidden rounded-3xl border border-[#C89B3C]/40 px-6 py-9 sm:px-10"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 right-10 h-52 w-52 rounded-full bg-sky-400/15 blur-3xl"
          />

          <div className="relative">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold tracking-wider text-sky-200 uppercase">
              {isRules ? (
                <BookOpen className="h-3.5 w-3.5 text-[#C89B3C]" />
              ) : (
                <Info className="h-3.5 w-3.5 text-sky-300" />
              )}
              <span>{isRules ? "Pravidla turnaje" : "Informace & Aktuality"}</span>
            </div>

            <h1 className="font-display hextech-gold-text text-3xl font-extrabold tracking-wide sm:text-4xl">
              {page.title}
            </h1>

            {page.subtitle && (
              <p className="mt-2.5 max-w-3xl text-sm text-sky-100/80 sm:text-base">
                {page.subtitle}
              </p>
            )}

            <div className="mt-4 inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5 text-[#C89B3C]" />
              <span>Poslední aktualizace: {formatCzechDate(page.updated_at)}</span>
            </div>
          </div>
        </header>

        {/* Editable Body Content */}
        <article
          key={`body-${page.slug}`}
          className="hextech-card animate-tab-enter-delay mt-6 rounded-3xl border border-[#C89B3C]/30 px-6 py-7 sm:px-10 sm:py-9"
        >
          {page.content.trim() ? (
            <RichContent content={page.content} settings={settings} />
          ) : (
            <p className="text-center text-sm text-slate-400">
              Obsah této stránky se připravuje.
            </p>
          )}
        </article>

        {/* Clean footer — NO admin links */}
        <footer className="mt-14 border-t border-slate-800/80 pt-6 text-center text-xs text-slate-500">
          <p className="inline-flex items-center gap-1.5">
            <Snowflake className="h-3.5 w-3.5 text-sky-400/60" />
            <span>{settings.name}</span>
            <span>•</span>
            <span>{settings.custom_texts?.footer_tagline || "GL & HF na Vyvolávačově žlebu"}</span>
          </p>
        </footer>
      </main>
    </div>
  );
}
