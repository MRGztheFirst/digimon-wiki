export type DailySave = { day: number; guesses: string[]; hint?: boolean };
export type DailyStats = { played: number; wins: number; streak: number; best: number; last: number; lastWin: number };

export const MAX_GUESSES = 8;
export const DAY_MS = 86_400_000;
export const SAVE_KEY = "digimondb:desafio";
export const STATS_KEY = "digimondb:desafio:stats";
export const EMPTY_STATS: DailyStats = { played: 0, wins: 0, streak: 0, best: 0, last: -1, lastWin: -1 };

const FIRST_DAY = Date.UTC(2026, 11, 1);
const BRASILIA_MS = 3 * 3_600_000;

export const clock = () => Date.now() - BRASILIA_MS;
export const today = () => Math.floor((clock() - FIRST_DAY) / DAY_MS);
export const msToNext = () => DAY_MS - (clock() % DAY_MS);

export function currentStreak(stats: DailyStats, day: number) {
  return stats.lastWin >= day - 1 ? stats.streak : 0;
}

export function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function writeStore(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export type StreakForm = { min: number; name: string; image: string; color: string };

export const STREAK_FORMS: StreakForm[] = [
  { min: 1, name: "Digitama", image: "/images/digitama.png", color: "#a3a3a3" },
  { min: 2, name: "Botamon", image: "/art/botamon.avif", color: "#fda4af" },
  { min: 3, name: "Koromon", image: "/art/koromon.avif", color: "#f9a8d4" },
  { min: 4, name: "Agumon", image: "/art/agumon.avif", color: "#fcd34d" },
  { min: 7, name: "Greymon", image: "/art/greymon.avif", color: "#fb923c" },
  { min: 14, name: "MetalGreymon", image: "/art/metalgreymon.avif", color: "#f43f5e" },
  { min: 30, name: "WarGreymon", image: "/art/wargreymon.avif", color: "#a855f7" },
];

export function streakForm(n: number) {
  return [...STREAK_FORMS].reverse().find((f) => n >= f.min) ?? null;
}

export function nextStreakForm(n: number) {
  return STREAK_FORMS.find((f) => f.min > n) ?? null;
}
