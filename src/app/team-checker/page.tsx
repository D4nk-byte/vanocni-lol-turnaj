import { Calculator, Snowflake } from "lucide-react";
import type { Metadata } from "next";
import { ensureCloudHydrated, getSettings } from "@/lib/db";
import { WinterSkinBackground } from "@/components/WinterSkinBackground";
import { PublicNavBar } from "@/components/PublicNavBar";
import { TeamCheckerClient } from "@/components/TeamCheckerClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Team Checker | Vánoční LoL Turnaj",
};

export default async function TeamCheckerPage() {
  await ensureCloudHydrated();
  const settings = getSettings();

  return (
    <div className="relative min-h-screen">
      <WinterSkinBackground />

      <main className="relative z-10 mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <PublicNavBar
          active="team-checker"
          tournamentName={settings.name}
          texts={settings.custom_texts}
        />

        {/* Page Header */}
        <header className="hextech-card animate-tab-enter relative mb-6 overflow-hidden rounded-3xl border border-[#C89B3C]/40 px-6 py-8 sm:px-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 right-10 h-52 w-52 rounded-full bg-sky-400/15 blur-3xl"
          />

          <div className="relative">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold tracking-wider text-sky-200 uppercase">
              <Calculator className="h-3.5 w-3.5 text-[#C89B3C]" />
              <span>Elo Kalkulačka týmu</span>
            </div>

            <h1 className="font-display hextech-gold-text text-3xl font-extrabold tracking-wide sm:text-4xl">
              Team Checker
            </h1>

            <p className="mt-2.5 max-w-3xl text-sm text-sky-100/80 sm:text-base">
              Ověřte si před registrací celkovou bodovou sílu vaší sestavy podle
              aktuálně nastavených pravidel turnaje. Stačí zadat Riot ID hráčů
              nebo přímo vybrat jejich ranky.
            </p>
          </div>
        </header>

        <div className="animate-tab-enter-delay">
          <TeamCheckerClient settings={settings} />
        </div>

        {/* Footer */}
        <footer className="mt-14 border-t border-slate-800/80 pt-6 text-center text-xs text-slate-500">
          <p className="inline-flex items-center gap-1.5">
            <Snowflake className="h-3.5 w-3.5 text-sky-400/60" />
            <span>{settings.name}</span>
            <span>•</span>
            <span>
              {settings.custom_texts?.footer_tagline ||
                "GL & HF na Vyvolávačově žlebu"}
            </span>
          </p>
        </footer>
      </main>
    </div>
  );
}
