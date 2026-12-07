"use client";

import { ArrowLeft, ArrowRight, Search, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { PX, type PixelIcon } from "@/components/pixel-icons";
import { useEffect, useId, useRef, useState } from "react";
import { DigimonAvatar } from "./digimon-avatar";
import { cn } from "@/lib/utils";
import { useI18n, useLocaleRouter } from "@/i18n/client";

export type SearchResult = {
  id: number;
  slug: string;
  name: string;
  nameJp: string | null;
  number: number;
  imageUrl: string | null;
  stage: { name: string; color: string } | null;
  attribute: { name: string; color: string } | null;
};

export type SearchTerm = { kind: string; href: string; label: string; sub: string; color: string | null };

export function useDigimonSearch(q: string, locale?: string, everything = false) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [terms, setTerms] = useState<SearchTerm[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      setTerms([]);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/search?lang=${locale}&q=${encodeURIComponent(q)}${everything ? "&all=1&limit=6" : ""}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((j) => {
          setResults(j.results ?? []);
          setTerms(j.terms ?? []);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, locale, everything]);
  return { results, terms, loading };
}

type Props = {
  compact?: boolean;
  placeholder?: string;
  onPick?: (r: SearchResult) => void;
  autoFocus?: boolean;
  className?: string;
  menuClassName?: string;
};

type Option = { href: string; digimon?: SearchResult; term?: SearchTerm };

const TERM_ICONS: Record<string, LucideIcon | PixelIcon> = {
  universo: PX.universes,
  estagio: PX.stages,
  atributo: PX.attributes,
  tipo: PX.types,
  familia: PX.families,
  grupo: PX.groups,
};

function TermIcon({ kind }: { kind: string }) {
  const Icon = TERM_ICONS[kind] ?? PX.types;
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[6px] bg-primary/10 text-primary" aria-hidden="true">
      <Icon size={18} />
    </span>
  );
}

export function SearchBox({ compact, placeholder, onPick, autoFocus, className, menuClassName }: Props) {
  const { locale, t } = useI18n();
  const router = useLocaleRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const everything = !onPick;
  const { results, terms, loading } = useDigimonSearch(q, locale, everything);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const term = q.trim();

  const options: Option[] = [...results.map((d) => ({ href: `/digimon/${d.slug}`, digimon: d })), ...terms.map((x) => ({ href: x.href, term: x }))];
  const enc = encodeURIComponent(term);
  const more = [
    { href: `/digimon?habilidade=${enc}`, icon: PX.matchups, label: t("Golpes e habilidades com “{q}”", { q: term }) },
    { href: `/digimon?para=${enc}`, icon: ArrowRight, label: t("Quem evolui para “{q}”", { q: term }) },
    { href: `/digimon?de=${enc}`, icon: ArrowLeft, label: t("Quem evolui de “{q}”", { q: term }) },
    { href: `/digimon?q=${enc}`, icon: SlidersHorizontal, label: t("Ver todos os resultados na busca avançada") },
  ];

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  useEffect(() => setActive(0), [results, terms]);

  function visit(href: string) {
    setOpen(false);
    router.push(href);
  }
  function pick(o: Option) {
    if (onPick && o.digimon) {
      setOpen(false);
      onPick(o.digimon);
      setQ("");
    } else visit(o.href);
  }
  function submit() {
    if (options[active] && open) return pick(options[active]);
    if (!onPick && term) visit(`/digimon?q=${enc}`);
  }

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <div className="relative">
        <Search className={cn("pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted", compact ? "left-3" : "left-4")} size={compact ? 15 : 19} />
        <input
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, options.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder ?? (compact ? t("Buscar Digimon...") : t("Buscar por nome: Agumon, オメガモン, Tailmon..."))}
          className={cn(
            "w-full border border-line bg-surface text-fg transition-colors placeholder:text-muted/80 focus:border-primary focus:outline-none",
            compact ? "h-9 rounded-[6px] border-transparent pl-9 pr-3 text-sm" : "h-14 rounded-[8px] pl-12 pr-4 text-base shadow-sm sm:text-[17px]",
          )}
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label={t("Buscar Digimon")}
        />
      </div>
      {open && term && (
        <div id={listId} role="listbox" className={cn("absolute top-full z-50 mt-1 max-h-[75vh] overflow-y-auto rounded-[8px] border border-line bg-surface text-fg shadow-xl shadow-black/20", menuClassName ?? "left-0 right-0")}>
          {options.length === 0 ? (
            <div className="px-4 py-3 text-sm text-muted">{loading ? t("Buscando...") : onPick ? t("Nenhum resultado.") : t("Nenhum Digimon ou página com esse nome. Tente as outras buscas abaixo.")}</div>
          ) : (
            options.map((o, i) => {
              const first = o.term && (i === 0 || !options[i - 1].term);
              return (
                <div key={o.href}>
                  {first && <div className={cn("px-3 pb-1 pt-2 font-mono text-[10.5px] uppercase tracking-wider text-muted", i > 0 && "border-t border-line")}>{t("Universos e classificações")}</div>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(o)}
                    className={cn("flex w-full items-center gap-3 px-3 py-2 text-left", i === active && "bg-surface-2")}
                  >
                    {o.digimon ? (
                      <>
                        <DigimonAvatar name={o.digimon.name} imageUrl={o.digimon.imageUrl} className="h-10 w-10 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-display text-[15px] font-semibold">{o.digimon.name}</div>
                          <div className="truncate text-[13px] text-muted">
                            {[o.digimon.nameJp, o.digimon.stage?.name, o.digimon.attribute?.name?.split(" (")[0]].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                      </>
                    ) : (
                      o.term && (
                        <>
                          <TermIcon kind={o.term.kind} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[15px] font-medium">{o.term.label}</div>
                            <div className="truncate text-[13px] text-muted">{o.term.sub}</div>
                          </div>
                        </>
                      )
                    )}
                  </button>
                </div>
              );
            })
          )}
          {everything && (
            <div className="border-t border-line py-1">
              {more.map((m) => (
                <button key={m.href} type="button" onClick={() => visit(m.href)} className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-[13px] text-muted hover:bg-surface-2 hover:text-primary">
                  <m.icon size={14} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{m.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
