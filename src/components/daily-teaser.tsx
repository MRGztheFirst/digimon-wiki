"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import Link from "@/components/link";
import { StreakBadge } from "@/components/streak-badge";
import { useI18n } from "@/i18n/client";
import { EMPTY_STATS, MAX_GUESSES, SAVE_KEY, STATS_KEY, currentStreak, msToNext, readStore, today, type DailySave, type DailyStats } from "@/lib/daily";
import { cn } from "@/lib/utils";

type Status = { day: number; tries: number; won: boolean; lost: boolean; streak: number };

function countdown() {
  const ms = msToNext();
  return `${Math.floor(ms / 3_600_000)}h${String(Math.floor((ms % 3_600_000) / 60_000)).padStart(2, "0")}`;
}

export function DailyTeaser({ className }: { className?: string }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<Status | null>(null);
  const [left, setLeft] = useState("");

  useEffect(() => {
    const day = today();
    const save = readStore<DailySave>(SAVE_KEY, { day, guesses: [] });
    const stats = readStore<DailyStats>(STATS_KEY, EMPTY_STATS);
    const won = stats.lastWin === day;
    setStatus({
      day,
      tries: save.day === day ? save.guesses.length : 0,
      won,
      lost: stats.last === day && !won,
      streak: currentStreak(stats, day),
    });
    setLeft(countdown());
    const id = setInterval(() => setLeft(countdown()), 30_000);
    return () => clearInterval(id);
  }, []);

  const tries = status?.tries ?? 0;
  const done = !!status && (status.won || status.lost);
  const text = !status || (!done && tries === 0)
    ? t("Adivinhe o Digimon secreto de hoje")
    : done
      ? `${status.won ? t("Você acertou!") : t("Não foi dessa vez")} · ${t("Próximo em")} ${left}`
      : t("{n} de {max} tentativas", { n: tries, max: MAX_GUESSES });
  const cta = done ? t("Ver resultado") : tries > 0 ? t("Continuar") : t("Jogar agora");

  return (
    <Link
      href="/desafio"
      className={cn("group flex max-w-xl items-center gap-3 rounded-[10px] border border-line bg-bg p-2.5 pr-4 transition-colors hover:border-primary/60", className)}
    >
      {status?.won ? (
        <span className="pop-in grid h-12 w-12 shrink-0 place-items-center rounded-[8px] border border-emerald-400/50 bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-900/20">
          <Check size={26} strokeWidth={3} aria-hidden="true" />
        </span>
      ) : (
        <span className="plate grid h-12 w-12 shrink-0 place-items-center rounded-[8px] border border-line">
          <span className="glow-pulse select-none font-display text-2xl font-bold text-primary/70" aria-hidden="true">?</span>
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold group-hover:text-primary">
            {t("Digimon do Dia")}
            {status && <span className="font-normal text-muted"> #{status.day}</span>}
          </span>
          {!!status?.streak && <StreakBadge n={status.streak} compact />}
        </span>
        <span className="mt-1 flex items-center gap-2">
          <span className="flex shrink-0 gap-0.5" aria-hidden="true">
            {Array.from({ length: MAX_GUESSES }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  i < tries ? (status?.won && i === tries - 1 ? "bg-emerald-500" : "bg-rose-500/80") : "bg-fg/15",
                )}
              />
            ))}
          </span>
          <span className="truncate text-xs text-muted">{text}</span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
        <span className="hidden min-[400px]:inline">{cta}</span>
        <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
