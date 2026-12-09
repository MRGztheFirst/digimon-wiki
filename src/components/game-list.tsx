"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "@/components/link";
import { PX } from "@/components/pixel-icons";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

export type GameItem = {
  key: string;
  name: string;
  short: string;
  href: string | null;
  year: number | null;
  color: string;
  label: string;
  reqTitle: string | null;
  alts: string[][];
  note: string | null;
  routeHref: string | null;
  teamHref: string | null;
};

const PAGE = 6;
type Motion = "slide-l" | "slide-r" | null;

const chipClass = "rounded-[3px] border border-line px-1.5 font-mono text-[11px] leading-5 tabular-nums";

function Chips({ chips, onMore, label }: { chips: string[]; onMore: () => void; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const items = [...el.children] as HTMLElement[];
    const more = items.pop()!;
    const fit = () => {
      for (let k = items.length; k >= 1; k--) {
        items.forEach((c, i) => (c.style.display = i < k ? "" : "none"));
        more.style.display = k < items.length ? "" : "none";
        more.textContent = `+${items.length - k}`;
        if (el.scrollHeight <= el.clientHeight + 1) return;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [chips.length, chips[0]]);
  return (
    <div ref={box} className="mt-1 flex max-h-12 flex-wrap gap-1 overflow-hidden">
      {chips.map((r) => <span key={r} className={cn("max-w-full truncate", chipClass)}>{r}</span>)}
      <button
        type="button"
        onClick={onMore}
        aria-label={label}
        title={label}
        className="rounded-[3px] border border-dashed border-primary/50 px-1.5 font-mono text-[11px] leading-5 text-primary transition-colors hover:border-primary hover:bg-primary/10"
        style={{ display: "none" }}
      />
    </div>
  );
}

function AllRequirements({ title, alts, onClose }: { title: string; alts: string[][]; onClose: () => void }) {
  const { t } = useI18n();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-label={title} className="absolute inset-0 z-10 flex flex-col bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-muted">{title}</span>
        <button ref={close} type="button" onClick={onClose} aria-label={t("Fechar")} className="grid size-7 shrink-0 place-items-center rounded-[3px] text-muted transition-colors hover:bg-surface-2 hover:text-fg">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
        {alts.map((alt, i) => (
          <div key={i}>
            {i > 0 && <div className="my-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">{t("ou")}</div>}
            <div className="flex flex-wrap gap-1">
              {alt.map((r) => <span key={r} className={chipClass}>{r}</span>)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GameList({ items }: { items: GameItem[] }) {
  const { t } = useI18n();
  const [page, setPage] = useState(0);
  const [motion, setMotion] = useState<Motion>(null);
  const [open, setOpen] = useState<string | null>(null);
  const pages = Math.ceil(items.length / PAGE);
  const turn = (dir: 1 | -1) => {
    setPage(page + dir);
    setOpen(null);
    setMotion(dir > 0 ? "slide-r" : "slide-l");
  };

  return (
    <div className="holo">
      {pages > 1 && (
        <div className="mb-4 flex items-center justify-between gap-4">
          <span className="font-mono text-xs tabular-nums text-muted">
            {page * PAGE + 1}–{Math.min(items.length, (page + 1) * PAGE)} / {items.length === 1 ? t("1 jogo") : t("{n} jogos", { n: items.length })}
          </span>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => turn(-1)} disabled={page === 0} aria-label={t("Anterior")} className="holo-btn">
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => turn(1)} disabled={page === pages - 1} aria-label={t("Próximo")} className="holo-btn">
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      <ul key={page} className={cn("grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-3", pages > 1 && "min-h-[81.75rem] sm:min-h-[40.5rem] xl:min-h-[26.75rem]")}>
        {items.map((g, i) => (
          <li
            key={g.key}
            className={cn("flex h-52", Math.floor(i / PAGE) !== page && "hidden", motion && "motion-safe:[animation:var(--anim)]")}
            style={motion ? ({ "--anim": `${motion} 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) ${(i % PAGE) * 30}ms backwards` } as React.CSSProperties) : undefined}
          >
            <div className="card group relative flex w-full flex-col overflow-hidden p-4 transition-colors hover:border-[var(--media)]" style={{ "--media": g.color } as React.CSSProperties}>
              <span className="absolute inset-x-0 top-0 h-[3px] origin-left scale-x-[0.18] bg-[var(--media)] transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:transition-none" aria-hidden="true" />
              <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted">
                <PX.game size={13} aria-hidden="true" style={{ color: g.color }} />
                {g.label}
                {g.year && <span className="ml-auto tabular-nums">{g.year}</span>}
              </span>
              {g.href ? (
                <Link href={g.href} className="mt-2 truncate font-semibold leading-snug hover:text-[var(--media)]" title={g.name}>{g.short}</Link>
              ) : (
                <span className="mt-2 truncate font-semibold leading-snug" title={g.name}>{g.short}</span>
              )}
              {g.reqTitle ? (
                <div className="mt-1.5 min-h-0">
                  <div className="line-clamp-1 text-sm text-muted">{g.reqTitle}</div>
                  <Chips chips={g.alts.flat()} onMore={() => setOpen(g.key)} label={t("Ver todos os requisitos")} />
                </div>
              ) : (
                g.note && <p className="mt-1 line-clamp-2 text-sm text-muted">{g.note}</p>
              )}
              {open === g.key && <AllRequirements title={g.reqTitle ?? ""} alts={g.alts} onClose={() => setOpen(null)} />}
              <div className="mt-auto flex gap-2 pt-3">
                {g.routeHref && (
                  <Link href={g.routeHref} className="btn btn-ghost h-8 min-w-0 flex-1 justify-center whitespace-nowrap px-2 text-[13px]">
                    <PX.route size={14} aria-hidden="true" />
                    {t("Como conseguir")}
                  </Link>
                )}
                {g.teamHref && (
                  <Link href={g.teamHref} className="btn btn-ghost h-8 min-w-0 flex-1 justify-center whitespace-nowrap px-2 text-[13px]">
                    <PX.team size={14} aria-hidden="true" />
                    {t("Pôr no time")}
                  </Link>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
