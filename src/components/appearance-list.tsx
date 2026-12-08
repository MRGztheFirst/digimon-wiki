"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "@/components/link";
import { WORK_ICONS } from "@/components/work-icons";
import { MEDIA_KINDS, MEDIA_KIND_KEYS, type MediaKind } from "@/lib/constants";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

export type AppearanceItem = { id: number; kind: MediaKind; year: number | null; name: string; href: string; note: string | null; color: string };

const PAGE = 12;
type Motion = "slide-l" | "slide-r" | "rise-in" | null;

export function AppearanceList({ items }: { items: AppearanceItem[] }) {
  const { t } = useI18n();
  const [kind, setKind] = useState<MediaKind | null>(null);
  const [page, setPage] = useState(0);
  const [motion, setMotion] = useState<Motion>(null);
  const kinds = MEDIA_KIND_KEYS.filter((k) => items.some((i) => i.kind === k));
  const list = kind ? items.filter((i) => i.kind === kind) : items;
  const pages = Math.ceil(list.length / PAGE);
  const choose = (k: MediaKind | null) => {
    setKind(k);
    setPage(0);
    setMotion("rise-in");
  };
  const turn = (dir: 1 | -1) => {
    setPage(page + dir);
    setMotion(dir > 0 ? "slide-r" : "slide-l");
  };
  const chip = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-xs transition-colors",
      active ? "border-primary bg-primary/10 font-medium text-primary" : "border-line text-fg/85 hover:border-fg/40",
    );

  return (
    <div className="holo">
      {(kinds.length > 1 || pages > 1) && (
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {kinds.length > 1 && (
              <>
                <button type="button" aria-pressed={!kind} onClick={() => choose(null)} className={chip(!kind)}>
                  {t("Todas")}
                  <span className="font-mono tabular-nums opacity-70">{items.length}</span>
                </button>
                {kinds.map((k) => {
                  const Icon = WORK_ICONS[k];
                  return (
                    <button key={k} type="button" aria-pressed={kind === k} onClick={() => choose(k)} className={chip(kind === k)}>
                      <Icon size={12} aria-hidden="true" />
                      {t(MEDIA_KINDS[k].plural)}
                      <span className="font-mono tabular-nums opacity-70">{items.filter((i) => i.kind === k).length}</span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
          {pages > 1 && (
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => turn(-1)} disabled={page === 0} aria-label={t("Anterior")} className="holo-btn">
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => turn(1)} disabled={page === pages - 1} aria-label={t("Próximo")} className="holo-btn">
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
      <ul key={`${kind}-${page}`} className={cn("grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-4", pages > 1 && "min-h-[104.25rem] sm:min-h-[51.75rem] lg:min-h-[25.5rem]")}>
        {list.map((a, i) => {
          const Icon = WORK_ICONS[a.kind];
          return (
            <li
              key={a.id}
              className={cn("flex h-32", Math.floor(i / PAGE) !== page && "hidden", motion && "motion-safe:[animation:var(--anim)]")}
              style={motion ? ({ "--anim": `${motion} 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) ${(i % PAGE) * 30}ms backwards` } as React.CSSProperties) : undefined}
            >
              <Link
                href={a.href}
                className="card group relative flex w-full flex-col overflow-hidden p-4 transition-colors hover:border-[var(--media)]"
                style={{ "--media": a.color } as React.CSSProperties}
              >
                <span className="absolute inset-x-0 top-0 h-[3px] origin-left scale-x-[0.18] bg-[var(--media)] transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:transition-none" aria-hidden="true" />
                <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted">
                  <Icon size={13} aria-hidden="true" style={{ color: a.color }} />
                  {t(MEDIA_KINDS[a.kind].label)}
                  {a.year && <span className="ml-auto tabular-nums">{a.year}</span>}
                </span>
                <span className="mt-2 line-clamp-2 font-semibold leading-snug">{a.name}</span>
                {a.note && <span className="mt-1 line-clamp-1 text-sm text-muted">{a.note}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
