"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

interface SkinTheme {
  id: string;
  name: string;
  effectLabel: string;
  imageUrl: string;
  overlayGradient: string;
  accentGlow: string;
  effectType: "aurora" | "hearth" | "festive" | "starlight" | "chimes";
}

const WINTER_SKINS: SkinTheme[] = [
  {
    id: "winterblessed-diana",
    name: "Winterblessed Diana",
    effectLabel: "Polární záře & krystaly",
    imageUrl:
      "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Diana_47.jpg",
    overlayGradient:
      "radial-gradient(ellipse 80% 55% at 50% 0%, rgba(56,189,248,0.22), transparent 65%), linear-gradient(180deg, rgba(9,20,40,0.68) 0%, rgba(9,20,40,0.88) 60%, rgba(6,13,28,0.96) 100%)",
    accentGlow: "rgba(56, 189, 248, 0.3)",
    effectType: "aurora",
  },
  {
    id: "santa-braum",
    name: "Santa Braum",
    effectLabel: "Vánice & jiskry krbu",
    imageUrl:
      "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Braum_10.jpg",
    overlayGradient:
      "radial-gradient(ellipse 75% 55% at 80% 10%, rgba(245,158,11,0.2), transparent 60%), radial-gradient(ellipse 60% 45% at 20% 90%, rgba(239,68,68,0.16), transparent 65%), linear-gradient(180deg, rgba(9,20,40,0.68) 0%, rgba(12,20,38,0.88) 60%, rgba(8,14,28,0.96) 100%)",
    accentGlow: "rgba(245, 158, 11, 0.3)",
    effectType: "hearth",
  },
  {
    id: "ambitious-elf-jinx",
    name: "Ambitious Elf Jinx",
    effectLabel: "Vánoční světýlka & sníh",
    imageUrl:
      "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Jinx_12.jpg",
    overlayGradient:
      "radial-gradient(ellipse 70% 50% at 30% 15%, rgba(16,185,129,0.2), transparent 60%), radial-gradient(ellipse 65% 45% at 75% 20%, rgba(244,63,94,0.18), transparent 60%), linear-gradient(180deg, rgba(9,20,40,0.66) 0%, rgba(9,20,40,0.88) 60%, rgba(6,13,28,0.96) 100%)",
    accentGlow: "rgba(16, 185, 129, 0.28)",
    effectType: "festive",
  },
  {
    id: "winter-wonder-soraka",
    name: "Winter Wonder Soraka",
    effectLabel: "Měsíční hvězdný prach",
    imageUrl:
      "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Soraka_9.jpg",
    overlayGradient:
      "radial-gradient(ellipse 80% 55% at 50% 10%, rgba(167,139,250,0.22), transparent 65%), radial-gradient(ellipse 60% 45% at 85% 80%, rgba(125,211,252,0.16), transparent 65%), linear-gradient(180deg, rgba(9,20,40,0.66) 0%, rgba(11,18,42,0.88) 60%, rgba(6,13,28,0.96) 100%)",
    accentGlow: "rgba(167, 139, 250, 0.3)",
    effectType: "starlight",
  },
  {
    id: "snow-day-bard",
    name: "Snow Day Bard",
    effectLabel: "Zimní orby & hustý sníh",
    imageUrl:
      "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Bard_5.jpg",
    overlayGradient:
      "radial-gradient(ellipse 75% 50% at 25% 15%, rgba(45,212,191,0.2), transparent 60%), radial-gradient(ellipse 60% 50% at 80% 75%, rgba(252,211,77,0.16), transparent 60%), linear-gradient(180deg, rgba(9,20,40,0.66) 0%, rgba(9,22,40,0.88) 60%, rgba(6,13,28,0.96) 100%)",
    accentGlow: "rgba(45, 212, 191, 0.28)",
    effectType: "chimes",
  },
];

const BASE_SNOW = [
  { left: "3%", size: 4, duration: 15, delay: -2, opacity: 0.45 },
  { left: "9%", size: 6, duration: 21, delay: -9, opacity: 0.32 },
  { left: "15%", size: 3, duration: 14, delay: -4, opacity: 0.5 },
  { left: "22%", size: 5, duration: 19, delay: -14, opacity: 0.35 },
  { left: "29%", size: 4, duration: 17, delay: -6, opacity: 0.42 },
  { left: "36%", size: 7, duration: 24, delay: -11, opacity: 0.26 },
  { left: "43%", size: 3, duration: 13, delay: -1, opacity: 0.48 },
  { left: "51%", size: 5, duration: 20, delay: -17, opacity: 0.36 },
  { left: "58%", size: 4, duration: 16, delay: -8, opacity: 0.4 },
  { left: "65%", size: 6, duration: 22, delay: -12, opacity: 0.3 },
  { left: "73%", size: 3, duration: 14, delay: -5, opacity: 0.5 },
  { left: "80%", size: 5, duration: 18, delay: -15, opacity: 0.34 },
  { left: "87%", size: 4, duration: 15, delay: -3, opacity: 0.44 },
  { left: "93%", size: 6, duration: 23, delay: -19, opacity: 0.28 },
  { left: "97%", size: 4, duration: 16, delay: -7, opacity: 0.4 },
];

const EMBERS = [
  { left: "8%", size: 5, duration: 9, delay: -1, color: "#FBBF24" },
  { left: "19%", size: 4, duration: 11, delay: -5, color: "#FB923C" },
  { left: "31%", size: 6, duration: 10, delay: -3, color: "#F59E0B" },
  { left: "44%", size: 4, duration: 12, delay: -8, color: "#FDE047" },
  { left: "57%", size: 5, duration: 9.5, delay: -2, color: "#F97316" },
  { left: "69%", size: 6, duration: 11.5, delay: -6, color: "#FBBF24" },
  { left: "82%", size: 4, duration: 10, delay: -4, color: "#EF4444" },
  { left: "91%", size: 5, duration: 12, delay: -9, color: "#FCD34D" },
];

const FESTIVE_LIGHTS = [
  { left: "6%", top: "4%", color: "#F43F5E", delay: "0s" },
  { left: "14%", top: "7%", color: "#FBBF24", delay: "0.6s" },
  { left: "23%", top: "3%", color: "#10B981", delay: "1.2s" },
  { left: "33%", top: "8%", color: "#38BDF8", delay: "0.3s" },
  { left: "44%", top: "4%", color: "#F43F5E", delay: "1.5s" },
  { left: "55%", top: "7%", color: "#FBBF24", delay: "0.8s" },
  { left: "66%", top: "3%", color: "#10B981", delay: "1.9s" },
  { left: "77%", top: "8%", color: "#38BDF8", delay: "0.4s" },
  { left: "87%", top: "4%", color: "#F43F5E", delay: "1.1s" },
  { left: "95%", top: "7%", color: "#FBBF24", delay: "1.7s" },
];

const STARS = [
  { left: "10%", top: "14%", size: 14, delay: "0s" },
  { left: "24%", top: "26%", size: 10, delay: "1.1s" },
  { left: "38%", top: "10%", size: 16, delay: "0.5s" },
  { left: "52%", top: "22%", size: 12, delay: "1.8s" },
  { left: "67%", top: "12%", size: 15, delay: "0.9s" },
  { left: "79%", top: "28%", size: 11, delay: "2.1s" },
  { left: "90%", top: "16%", size: 14, delay: "1.4s" },
  { left: "16%", top: "62%", size: 11, delay: "0.7s" },
  { left: "84%", top: "68%", size: 13, delay: "1.6s" },
];

const CHIMES = [
  { left: "12%", top: "28%", size: 22, delay: "0s", color: "#5EEAD4" },
  { left: "28%", top: "65%", size: 18, delay: "1.5s", color: "#FDE68A" },
  { left: "48%", top: "20%", size: 26, delay: "0.8s", color: "#7DD3FC" },
  { left: "68%", top: "58%", size: 20, delay: "2.2s", color: "#FCD34D" },
  { left: "85%", top: "32%", size: 24, delay: "1.1s", color: "#5EEAD4" },
  { left: "92%", top: "74%", size: 16, delay: "2.8s", color: "#BAE6FD" },
];

const STORAGE_KEY = "vanocni_lol_last_skin_idx";

interface WinterSkinBackgroundProps {
  showThemeBadge?: boolean;
}

export function WinterSkinBackground({
  showThemeBadge = true,
}: WinterSkinBackgroundProps) {
  const [skinIndex, setSkinIndex] = useState<number>(0);

  useEffect(() => {
    try {
      const prevRaw = sessionStorage.getItem(STORAGE_KEY);
      const prev = prevRaw !== null ? Number(prevRaw) : -1;
      // Pick a strictly different random skin from the 5 available on every refresh
      const candidates = WINTER_SKINS.map((_, idx) => idx).filter(
        (idx) => idx !== prev
      );
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      sessionStorage.setItem(STORAGE_KEY, String(next));
      setSkinIndex(next);
    } catch {
      setSkinIndex(Math.floor(Math.random() * WINTER_SKINS.length));
    }
  }, []);

  const skin = WINTER_SKINS[skinIndex] ?? WINTER_SKINS[0];

  function handleNextTheme() {
    const next = (skinIndex + 1) % WINTER_SKINS.length;
    setSkinIndex(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#091428]"
      >
        {/* Full-bleed Christmas LoL Skin Splash Art */}
        <div
          key={skin.id}
          className="animate-slow-zoom absolute inset-0 bg-cover bg-top opacity-35 transition-opacity duration-700"
          style={{ backgroundImage: `url(${skin.imageUrl})` }}
        />

        {/* Hextech Dark Vignette & Color Grading */}
        <div
          className="absolute inset-0 transition-all duration-700"
          style={{ background: skin.overlayGradient }}
        />

        {/* Skin-Specific Atmospheric Effect Layer */}
        {skin.effectType === "aurora" && (
          <>
            <div
              className="aurora-ribbon absolute -top-24 left-[-10%] h-72 w-[120%] blur-3xl"
              style={{
                background:
                  "linear-gradient(90deg, transparent 5%, rgba(56,189,248,0.35) 28%, rgba(167,139,250,0.3) 50%, rgba(200,155,60,0.26) 72%, transparent 95%)",
              }}
            />
            {BASE_SNOW.map((f, i) => (
              <span
                key={`a-${i}`}
                className="snowflake"
                style={{
                  left: f.left,
                  width: `${f.size + 1}px`,
                  height: `${f.size + 1}px`,
                  opacity: f.opacity,
                  boxShadow: "0 0 8px rgba(125,211,252,0.7)",
                  animationDuration: `${f.duration}s`,
                  animationDelay: `${f.delay}s`,
                }}
              />
            ))}
          </>
        )}

        {skin.effectType === "hearth" && (
          <>
            {BASE_SNOW.map((f, i) => (
              <span
                key={`h-s-${i}`}
                className="blizzard-flake"
                style={{
                  left: f.left,
                  width: `${f.size}px`,
                  height: `${f.size}px`,
                  opacity: f.opacity * 0.9,
                  animationDuration: `${Math.max(8, f.duration - 6)}s`,
                  animationDelay: `${f.delay}s`,
                }}
              />
            ))}
            {EMBERS.map((e, i) => (
              <span
                key={`h-e-${i}`}
                className="ember-spark"
                style={{
                  left: e.left,
                  width: `${e.size}px`,
                  height: `${e.size}px`,
                  backgroundColor: e.color,
                  boxShadow: `0 0 12px 2px ${e.color}`,
                  animationDuration: `${e.duration}s`,
                  animationDelay: `${e.delay}s`,
                }}
              />
            ))}
          </>
        )}

        {skin.effectType === "festive" && (
          <>
            {FESTIVE_LIGHTS.map((l, i) => (
              <span
                key={`f-l-${i}`}
                className="twinkle-star fixed rounded-full blur-[1px]"
                style={{
                  left: l.left,
                  top: l.top,
                  width: "10px",
                  height: "10px",
                  backgroundColor: l.color,
                  boxShadow: `0 0 20px 6px ${l.color}`,
                  animationDelay: l.delay,
                }}
              />
            ))}
            {BASE_SNOW.map((f, i) => (
              <span
                key={`f-s-${i}`}
                className="snowflake"
                style={{
                  left: f.left,
                  width: `${f.size}px`,
                  height: `${f.size}px`,
                  opacity: f.opacity,
                  animationDuration: `${f.duration}s`,
                  animationDelay: `${f.delay}s`,
                }}
              />
            ))}
          </>
        )}

        {skin.effectType === "starlight" && (
          <>
            <div
              className="absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full blur-3xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(196,181,253,0.32) 0%, rgba(125,211,252,0.12) 55%, transparent 75%)",
              }}
            />
            {STARS.map((s, i) => (
              <svg
                key={`st-${i}`}
                viewBox="0 0 24 24"
                className="twinkle-star fixed text-sky-200/85"
                style={{
                  left: s.left,
                  top: s.top,
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  animationDelay: s.delay,
                  filter: "drop-shadow(0 0 6px rgba(167,139,250,0.85))",
                }}
              >
                <path
                  fill="currentColor"
                  d="M12 1l2.2 8.8L23 12l-8.8 2.2L12 23l-2.2-8.8L1 12l8.8-2.2L12 1z"
                />
              </svg>
            ))}
            {BASE_SNOW.map((f, i) => (
              <span
                key={`st-s-${i}`}
                className="snowflake"
                style={{
                  left: f.left,
                  width: `${f.size}px`,
                  height: `${f.size}px`,
                  opacity: f.opacity * 0.85,
                  animationDuration: `${f.duration + 2}s`,
                  animationDelay: `${f.delay}s`,
                }}
              />
            ))}
          </>
        )}

        {skin.effectType === "chimes" && (
          <>
            {CHIMES.map((c, i) => (
              <span
                key={`ch-${i}`}
                className="chime-orb fixed rounded-full blur-[2px]"
                style={{
                  left: c.left,
                  top: c.top,
                  width: `${c.size}px`,
                  height: `${c.size}px`,
                  background: `radial-gradient(circle, ${c.color} 0%, transparent 70%)`,
                  boxShadow: `0 0 24px 4px ${c.color}66`,
                  animationDelay: c.delay,
                }}
              />
            ))}
            {BASE_SNOW.map((f, i) => (
              <span
                key={`ch-s-${i}`}
                className="snowflake"
                style={{
                  left: f.left,
                  width: `${f.size + 2}px`,
                  height: `${f.size + 2}px`,
                  opacity: f.opacity,
                  animationDuration: `${f.duration - 2}s`,
                  animationDelay: `${f.delay}s`,
                }}
              />
            ))}
          </>
        )}
      </div>

      {/* Subtle corner badge showing only active skin name + quick switch */}
      {showThemeBadge && (
        <button
          type="button"
          onClick={handleNextTheme}
          title="Kliknutím přepnete na další vánoční motiv"
          className="fixed bottom-4 left-4 z-30 hidden items-center gap-2 rounded-full border border-[#C89B3C]/35 bg-slate-950/75 px-3 py-1.5 text-[11px] font-medium text-sky-100/85 backdrop-blur-md transition hover:border-[#C89B3C]/75 hover:text-white sm:inline-flex"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" />
          <span>{skin.name}</span>
        </button>
      )}
    </>
  );
}
