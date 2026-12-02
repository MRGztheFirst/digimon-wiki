"use client";

import { Eye, EyeOff } from "lucide-react";
import { DigimonAvatar } from "@/components/digimon-avatar";
import { useI18n } from "@/i18n/client";
import { STREAK_FORMS, nextStreakForm, streakForm } from "@/lib/daily";
import { cn } from "@/lib/utils";

export function StreakBadge({ n, compact, className }: { n: number; compact?: boolean; className?: string }) {
  const { t } = useI18n();
  const form = streakForm(n);
  if (!form) return null;
  const next = nextStreakForm(n);
  const days = t(n === 1 ? "{n} dia seguido" : "{n} dias seguidos", { n });
  const title = next ? `${days} · ${t("Próxima evolução: {name}, com {n} dias seguidos", { name: next.name, n: next.min })}` : days;
  return (
    <span
      title={title}
      aria-label={`${days} · ${form.name}`}
      className={cn("pop-in flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold", compact ? "h-6 pl-0.5 pr-2 text-[11px]" : "h-7 pl-0.5 pr-2.5 text-xs", className)}
      style={{ borderColor: `color-mix(in oklab, ${form.color} 65%, transparent)`, background: `color-mix(in oklab, ${form.color} 16%, var(--surface))` }}
    >
      <DigimonAvatar name={form.name} imageUrl={form.image} sizes="48px" className={cn("rounded-full!", compact ? "h-5 w-5" : "h-6 w-6")} />
      {!compact && <span>{form.name}</span>}
      <span className="font-mono tabular-nums">{compact ? n : `· ${n}`}</span>
    </span>
  );
}

export function StreakLadder({ n, open, onToggle, className }: { n: number; open: boolean; onToggle: () => void; className?: string }) {
  const { t } = useI18n();
  const form = streakForm(n);
  const next = nextStreakForm(n);
  const reached = form ? STREAK_FORMS.indexOf(form) : -1;
  const left = next ? next.min - n : 0;
  const status = !form
    ? t("Acerte hoje para chocar seu Digitama.")
    : !next
      ? t("Sua sequência chegou ao WarGreymon!")
      : t(left === 1 ? "Falta {n} vitória seguida para {name}." : "Faltam {n} vitórias seguidas para {name}.", { n: left, name: next.name });
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <button type="button" onClick={onToggle} aria-expanded={open} className="group flex items-center gap-2">
          <span className="label">{t("Evolução da sequência")}</span>
          <span className="grid h-7 w-7 place-items-center rounded-full border border-line text-muted transition-colors group-hover:border-primary/60 group-hover:text-primary">
            {open ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
          </span>
        </button>
        {open && <p className="text-xs text-muted">{status}</p>}
      </div>
      {open && (
      <ol className="fade-in relative mt-3 grid grid-cols-7 gap-1">
        <span aria-hidden="true" className="absolute left-[7%] right-[7%] top-[18px] h-1 rounded-full bg-fg/10 sm:top-[22px]" />
        <span
          aria-hidden="true"
          className="grow-x absolute left-[7%] top-[18px] h-1 rounded-full bg-primary sm:top-[22px]"
          style={{ width: `${(Math.max(0, reached) / (STREAK_FORMS.length - 1)) * 86}%` }}
        />
        {STREAK_FORMS.map((f, i) => {
          const done = i <= reached;
          const current = i === reached;
          return (
            <li key={f.name} className="relative flex flex-col items-center text-center" title={`${f.name} · ${t(f.min === 1 ? "{n} dia seguido" : "{n} dias seguidos", { n: f.min })}`}>
              <span
                className={cn("rounded-full p-0.5 transition", current && "scale-110")}
                style={{ background: done ? f.color : "var(--line)", boxShadow: current ? `0 0 0 3px color-mix(in oklab, ${f.color} 35%, transparent)` : undefined }}
              >
                <DigimonAvatar name={f.name} imageUrl={f.image} sizes="48px" className={cn("h-8 w-8 rounded-full! sm:h-10 sm:w-10", !done && "opacity-40 grayscale")} />
              </span>
              <span className={cn("mt-1.5 hidden w-full truncate text-[11px] font-medium sm:block", !done && "text-muted")}>{f.name}</span>
              <span className={cn("font-mono text-[10px] tabular-nums", current ? "font-semibold text-fg" : "text-muted")}>
                {f.min === STREAK_FORMS[STREAK_FORMS.length - 1].min ? `${f.min}+` : f.min}
              </span>
            </li>
          );
        })}
      </ol>
      )}
    </div>
  );
}
