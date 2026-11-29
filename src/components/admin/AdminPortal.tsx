"use client";

import { useState } from "react";
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Gift,
  Lock,
  LogOut,
  Settings,
  Shield,
  Swords,
  Terminal,
  Tv,
  Type,
  Users,
  AlertCircle,
} from "lucide-react";
import type { TournamentData } from "@/lib/types";
import { WinterSkinBackground } from "../WinterSkinBackground";
import { TournamentControlSection } from "./TournamentControlSection";
import { TeamsManagerSection } from "./TeamsManagerSection";
import { MatchesManagerSection } from "./MatchesManagerSection";
import { SponsorsManagerSection } from "./SponsorsManagerSection";
import { EloBalanceSection } from "./EloBalanceSection";
import { PageTextEditorSection } from "./PageTextEditorSection";
import { PagesEditorSection } from "./PagesEditorSection";
import { StreamersManagerSection } from "./StreamersManagerSection";
import { AdminConsoleSection } from "./AdminConsoleSection";

interface AdminPortalProps {
  initialAuthenticated: boolean;
  initialData: TournamentData | null;
}

type AdminTab =
  | "control"
  | "teams"
  | "matches"
  | "sponsors"
  | "elo"
  | "texts"
  | "pages"
  | "streamers"
  | "console";

export function AdminPortal({
  initialAuthenticated,
  initialData,
}: AdminPortalProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [data, setData] = useState<TournamentData | null>(initialData);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("control");
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function showToast(text: string, type: "success" | "error" = "success") {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }

  async function loadAdminData() {
    const res = await fetch("/api/admin/tournament", { cache: "no-store" });
    if (res.status === 401) {
      setAuthenticated(false);
      setData(null);
      return;
    }
    if (res.ok) {
      const json: TournamentData = await res.json();
      setData(json);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error || "Přihlášení se nezdařilo.");
        return;
      }
      setPassword("");
      setAuthenticated(true);
      await loadAdminData();
    } catch {
      setLoginError("Chyba spojení se serverem.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setData(null);
  }

  if (!authenticated || !data) {
    return (
      <div className="relative flex min-h-screen items-center justify-center px-4">
        <WinterSkinBackground showThemeBadge={false} />
        <div className="hextech-card relative z-10 w-full max-w-md rounded-2xl border border-[#C89B3C]/45 p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C89B3C]/50 bg-[#C89B3C]/15">
              <Shield className="h-7 w-7 text-[#C89B3C]" />
            </div>
            <h1 className="font-display hextech-gold-text text-2xl font-bold">
              Správa turnaje
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Pro přístup do administrace zadejte přístupový token správce. Po
              10 chybných pokusech dojde k trvalému zablokování.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-semibold tracking-wider text-sky-200/80 uppercase"
              >
                Přístupový token správce
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Vložte přístupový token..."
                  required
                  autoFocus
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2.5 pr-4 pl-10 font-mono text-sm text-white placeholder-slate-500 outline-none transition focus:border-[#C89B3C]"
                />
              </div>
            </div>

            {loginError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110 disabled:opacity-60"
            >
              {loginLoading ? "Ověřuji..." : "Přihlásit se"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <WinterSkinBackground showThemeBadge={false} />

      {/* Toast notification */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50">
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-md ${
              toast.type === "success"
                ? "border-emerald-500/50 bg-emerald-950/90 text-emerald-100"
                : "border-rose-500/50 bg-rose-950/90 text-rose-100"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-400" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Admin top bar */}
        <header className="hextech-card flex flex-col justify-between gap-4 rounded-2xl border border-[#C89B3C]/40 px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#C89B3C]/50 bg-[#C89B3C]/15">
              <Shield className="h-5 w-5 text-[#C89B3C]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg font-bold text-[#F0E6D2] sm:text-xl">
                  Administrace turnaje
                </h1>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                    data.settings.mode === "LIVE"
                      ? "border-rose-500/60 bg-rose-500/20 text-rose-200"
                      : data.settings.mode === "LOCK_IN"
                      ? "border-sky-400/60 bg-sky-500/20 text-sky-200"
                      : "border-[#C89B3C]/60 bg-[#C89B3C]/15 text-amber-200"
                  }`}
                >
                  {data.settings.mode === "LIVE"
                    ? "Mód: Turnaj spuštěn"
                    : data.settings.mode === "LOCK_IN"
                    ? "Mód: Lock-in fáze"
                    : "Mód: Před turnajem"}
                </span>
              </div>
              <p className="text-xs text-slate-400">{data.settings.name}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
            >
              <span>Veřejný pohled</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-rose-500/50 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Odhlásit</span>
            </button>
          </div>
        </header>

        {/* 3-section navigation */}
        <nav className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-[#C89B3C]/25 bg-slate-950/70 p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("control")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "control"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>1. Ovládání turnaje</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("teams")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "teams"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>2. Týmy a soupisky ({data.teams.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("matches")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "matches"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <Swords className="h-4 w-4" />
            <span>3. Zápasy a pavouk ({data.matches.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("sponsors")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "sponsors"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <Gift className="h-4 w-4" />
            <span>4. Sponzoři ({data.sponsors?.length ?? 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("elo")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "elo"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>5. Elo &amp; Balanc</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("texts")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "texts"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <Type className="h-4 w-4" />
            <span>6. Editor textů</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("pages")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "pages"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>7. Informace &amp; Pravidla</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("streamers")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "streamers"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <Tv className="h-4 w-4" />
            <span>8. Streameři ({data.streamers?.length ?? 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("console")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
              activeTab === "console"
                ? "bg-gradient-to-r from-[#C89B3C] to-amber-500 text-slate-950 shadow"
                : "text-slate-300 hover:bg-slate-900/70 hover:text-white"
            }`}
          >
            <Terminal className="h-4 w-4" />
            <span>9. Konzole</span>
          </button>
        </nav>

        {/* Active section */}
        <main className="mt-6">
          {activeTab === "control" && (
            <TournamentControlSection
              settings={data.settings}
              teamsCount={data.teams.length}
              matchesCount={data.matches.length}
              onDataChange={setData}
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}

          {activeTab === "teams" && (
            <TeamsManagerSection
              teams={data.teams}
              settings={data.settings}
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}

          {activeTab === "matches" && (
            <MatchesManagerSection
              teams={data.teams}
              matches={data.matches}
              currentFormat={data.settings.bracket_format ?? "SINGLE_ELIMINATION"}
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}

          {activeTab === "sponsors" && (
            <SponsorsManagerSection
              sponsors={data.sponsors ?? []}
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}

          {activeTab === "elo" && (
            <EloBalanceSection
              settings={data.settings}
              teams={data.teams}
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}

          {activeTab === "texts" && (
            <PageTextEditorSection
              data={data}
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}

          {activeTab === "pages" && (
            <PagesEditorSection
              pages={data.pages ?? []}
              settings={data.settings}
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}

          {activeTab === "streamers" && (
            <StreamersManagerSection
              streamers={data.streamers ?? []}
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}

          {activeTab === "console" && (
            <AdminConsoleSection
              onReload={loadAdminData}
              showToast={showToast}
            />
          )}
        </main>
      </div>
    </div>
  );
}
