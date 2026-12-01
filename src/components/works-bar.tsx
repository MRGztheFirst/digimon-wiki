"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Search, X } from "lucide-react";
import { MEDIA_KINDS, mediaKindOf, type MediaKind } from "@/lib/constants";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { WORK_ICONS } from "./work-icons";

export type WorkChoice = { slug: string; name: string; kind: string; year: number | null; color: string; count: number; appears: boolean; main: boolean };

const ORDER: MediaKind[] = ["game", "anime", "movie", "vpet", "card", "manga", "other"];
const MAX_SUGGESTIONS = 6;

export function WorksBar({ choices, selected, digimon }: { choices: WorkChoice[]; selected: string[]; digimon: string | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyRelevant, setOnlyRelevant] = useState(!!digimon);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const bySlug = useMemo(() => new Map(choices.map((c) => [c.slug, c])), [choices]);
  const picked = selected.map((s) => bySlug.get(s)).filter((c): c is WorkChoice => !!c);
  const relevant = (c: WorkChoice) => c.count > 0 || c.appears;

  const go = (slugs: string[]) => {
    const qs = new URLSearchParams();
    if (digimon) qs.set("digimon", digimon);
    if (slugs.length) qs.set("m", slugs.join(","));
    router.push(`/universos/comparar?${qs}`, { scroll: false });
  };
  const toggle = (slug: string) => go(selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug]);

  const suggestions = choices
    .filter((c) => !selected.includes(c.slug) && c.count > 0)
    .sort((a, b) => b.count - a.count || Number(b.main) - Number(a.main))
    .slice(0, MAX_SUGGESTIONS);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hits = choices.filter((c) => (!q || c.name.toLowerCase().includes(q)) && (!onlyRelevant || !digimon || relevant(c)));
    return ORDER.map((k) => ({
      kind: k,
      items: hits.filter((c) => mediaKindOf(c.kind) === k).sort((a, b) => b.count - a.count || Number(b.main) - Number(a.main) || (a.year ?? 9999) - (b.year ?? 9999)),
    })).filter((g) => g.items.length);
  }, [choices, query, onlyRelevant, digimon]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="card space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="label">
          {t("Obras na comparação")} <span className="font-mono text-muted/70">· {picked.length}</span>
        </div>
        {picked.length > 0 && (
          <button type="button" onClick={() => go([])} className="text-xs font-medium text-muted hover:text-fg">
            {t("Limpar")}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {picked.map((c, i) => {
          const Icon = WORK_ICONS[mediaKindOf(c.kind)];
          return (
            <div
              key={c.slug}
              className="pop-in group relative flex min-w-0 max-w-full items-center gap-2.5 overflow-hidden rounded-lg border bg-surface py-2 pl-3 pr-1.5"
              style={{ "--c": c.color, borderColor: "color-mix(in oklab, var(--c) 40%, var(--line))", animationDelay: `${i * 40}ms` } as React.CSSProperties}
            >
              <span className="absolute inset-y-0 left-0 w-1" style={{ background: "var(--c)" }} />
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md" style={{ background: "color-mix(in oklab, var(--c) 16%, transparent)", color: "color-mix(in oklab, var(--c) 75%, var(--fg))" }}>
                <Icon size={15} />
              </span>
              <span className="min-w-0">
                <span className="block max-w-56 truncate text-sm font-semibold leading-tight">{c.name}</span>
                <span className="block text-[11px] text-muted">
                  {t(MEDIA_KINDS[mediaKindOf(c.kind)].label)}
                  {c.year ? ` · ${c.year}` : ""}
                  {digimon && c.count > 0 ? ` · ${c.count === 1 ? t("1 evolução") : t("{n} evoluções", { n: c.count })}` : ""}
                </span>
              </span>
              <button
                type="button"
                onClick={() => toggle(c.slug)}
                aria-label={t("Remover {name}", { name: c.name })}
                title={t("Remover {name}", { name: c.name })}
                className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}

        <div ref={root} className="relative">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className={cn(
              "flex h-full min-h-[3.25rem] items-center gap-2 rounded-lg border border-dashed px-4 text-sm font-medium transition-colors",
              open ? "border-primary bg-primary/10 text-primary" : "border-line text-muted hover:border-primary/60 hover:text-primary",
            )}
          >
            <Plus size={16} className={cn("transition-transform", open && "rotate-45")} />
            {t("Adicionar obra")}
          </button>

          {open && (
            <div className="fade-in absolute left-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-[8px] border border-line bg-surface shadow-xl shadow-black/25">
              <div className="space-y-2 border-b border-line p-2">
                <div className="relative">
                  <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    ref={input}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("Buscar obra...")}
                    aria-label={t("Buscar obra")}
                    autoComplete="off"
                    spellCheck={false}
                    className="input h-9 pl-8 text-sm"
                  />
                </div>
                {digimon && (
                  <label className="flex cursor-pointer items-center gap-2 px-1 text-xs text-muted">
                    <input type="checkbox" checked={onlyRelevant} onChange={(e) => setOnlyRelevant(e.target.checked)} className="accent-[var(--primary)]" />
                    {t("Só obras com dados deste Digimon")}
                  </label>
                )}
              </div>
              <div className="scroll-slim max-h-80 overflow-y-auto p-1">
                {groups.map((g) => {
                  const Icon = WORK_ICONS[g.kind];
                  return (
                    <div key={g.kind}>
                      <div className="flex items-center gap-1.5 px-2.5 pb-1 pt-2.5 font-mono text-[10.5px] uppercase tracking-wider text-muted">
                        <Icon size={12} />
                        {t(MEDIA_KINDS[g.kind].plural)}
                      </div>
                      {g.items.map((c) => {
                        const on = selected.includes(c.slug);
                        return (
                          <button
                            key={c.slug}
                            type="button"
                            onClick={() => toggle(c.slug)}
                            className={cn("flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-left text-sm hover:bg-surface-2", on && "font-medium")}
                          >
                            <span
                              className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors", !on && "border-line")}
                              style={on ? { background: c.color, borderColor: c.color } : undefined}
                            >
                              {on && <Check size={11} strokeWidth={3} className="text-white" />}
                            </span>
                            <span className="min-w-0 flex-1 truncate">{c.name}</span>
                            {c.year && <span className="shrink-0 font-mono text-[11px] text-muted/70">{c.year}</span>}
                            {digimon && c.count > 0 && (
                              <span className="shrink-0 rounded-full px-1.5 font-mono text-[10.5px] font-semibold" style={{ background: "color-mix(in oklab, " + c.color + " 16%, transparent)", color: "color-mix(in oklab, " + c.color + " 70%, var(--fg))" }}>
                                {c.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
                {!groups.length && <p className="px-2.5 py-6 text-center text-sm text-muted">{t("Nenhuma obra encontrada.")}</p>}
              </div>
            </div>
          )}
        </div>
      </div>

      {digimon && suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
          <span className="mr-1 text-xs text-muted">{t("Sugestões:")}</span>
          {suggestions.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => toggle(c.slug)}
              className="group inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-fg/80 transition-colors hover:text-fg"
              style={{ "--c": c.color } as React.CSSProperties}
            >
              <span className="h-1.5 w-1.5 rounded-full transition-transform group-hover:scale-150" style={{ background: "var(--c)" }} />
              {c.name}
              <span className="font-mono text-[10.5px] text-muted">{c.count}</span>
              <Plus size={12} className="text-muted group-hover:text-fg" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
