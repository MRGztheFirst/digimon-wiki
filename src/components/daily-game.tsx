"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Award, CalendarDays, Check, CircleHelp, Eye, Flag, Hexagon, Layers, Search, Share2, Tags, Target, Timer, Trophy, X } from "lucide-react";
import Link from "@/components/link";
import { DigimonAvatar } from "@/components/digimon-avatar";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";
import { artSources, cn } from "@/lib/utils";
import { StreakBadge, StreakLadder } from "@/components/streak-badge";
import { EMPTY_STATS, MAX_GUESSES, SAVE_KEY, STATS_KEY, STREAK_FORMS, currentStreak, msToNext, readStore, today as todayIndex, writeStore, type DailySave as Saved, type DailyStats as Stats } from "@/lib/daily";

type Raw = {
  stages: Record<string, [string, number, string]>;
  attributes: Record<string, [string, string]>;
  types: Record<string, string>;
  families: Record<string, [string, string, string]>;
  digimon: [string, string, string | null, string, number, number, number[], number[], number | null][];
};

type Mon = {
  slug: string;
  name: string;
  nameJp: string | null;
  image: string;
  stage: number;
  attribute: number;
  types: number[];
  families: number[];
  year: number | null;
  search: string;
};

type State = "hit" | "near" | "miss";
type Cell = { state: State; dir?: "up" | "down"; content: React.ReactNode };

const HINT_AFTER = 4;
const GRID = "grid grid-cols-[minmax(160px,1.3fr)_repeat(5,minmax(100px,1fr))] gap-1.5";

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9぀-ヿ一-鿿]/g, "");
}

function hash(s: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

function pickSecret(pool: Mon[], day: number) {
  let best = pool[0];
  let bestScore = Infinity;
  for (const m of pool) {
    const score = hash(`${day}:${m.slug}`);
    if (score < bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function setState(a: number[], b: number[]): State {
  if (a.length === b.length && a.every((x) => b.includes(x))) return "hit";
  return a.some((x) => b.includes(x)) ? "near" : "miss";
}

function ink(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? "#111827" : "#ffffff";
}

const CELL_STYLE: Record<State, string> = {
  hit: "border-emerald-400/50 bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-900/20",
  near: "border-amber-300/60 bg-gradient-to-b from-amber-400 to-amber-500 text-amber-950 shadow-sm shadow-amber-900/20",
  miss: "border-line bg-surface text-fg/75",
};

const SWATCH: Record<State, string> = {
  hit: "border-emerald-400/50 bg-emerald-500",
  near: "border-amber-300/60 bg-amber-400",
  miss: "border-line bg-surface",
};

const EMOJI: Record<State, string> = { hit: "🟩", near: "🟨", miss: "⬛" };

function useCountdown() {
  const [left, setLeft] = useState("");
  useEffect(() => {
    const tick = () => {
      const ms = msToNext();
      const h = Math.floor(ms / 3_600_000);
      const m = Math.floor((ms % 3_600_000) / 60_000);
      const s = Math.floor((ms % 60_000) / 1000);
      setLeft([h, m, s].map((n) => String(n).padStart(2, "0")).join(":"));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return left;
}

function Dot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/50" style={{ background: color }} aria-hidden="true" />
      <span className="line-clamp-2">{label}</span>
    </span>
  );
}

export function DailyGame() {
  const { t, locale } = useI18n();
  const [raw, setRaw] = useState<Raw | null>(null);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState<number | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [hint, setHint] = useState(false);
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const [help, setHelp] = useState(false);
  const [ladder, setLadder] = useState(false);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const countdown = useCountdown();

  useEffect(() => {
    const today = todayIndex();
    const saved = readStore<Saved>(SAVE_KEY, { day: today, guesses: [] });
    setDay(today);
    if (saved.day === today) {
      setGuesses(saved.guesses);
      setHint(!!saved.hint);
    }
    const stored = readStore(STATS_KEY, EMPTY_STATS);
    setStats(stored);
    if (stored.played === 0 && !(saved.day === today && saved.guesses.length)) setHelp(true);
    fetch(localizePath("/desafio/dados", locale))
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setRaw)
      .catch(() => setFailed(true));
  }, [locale]);

  const pool = useMemo<Mon[]>(
    () =>
      raw?.digimon.map(([slug, name, nameJp, image, stage, attribute, types, families, year]) => ({
        slug, name, nameJp, image, stage, attribute, types, families, year,
        search: normalize(`${name} ${nameJp ?? ""}`),
      })) ?? [],
    [raw],
  );
  const bySlug = useMemo(() => new Map(pool.map((m) => [m.slug, m])), [pool]);
  const secret = useMemo(() => (pool.length && day !== null ? pickSecret(pool, day) : null), [pool, day]);
  const rows = useMemo(() => guesses.map((s) => bySlug.get(s)).filter((m): m is Mon => !!m), [guesses, bySlug]);
  const won = !!secret && rows.some((m) => m.slug === secret.slug);
  const over = won || rows.length >= MAX_GUESSES;
  const misses = rows.filter((m) => m.slug !== secret?.slug).length;
  const streak = day === null ? 0 : currentStreak(stats, day);

  const display = (m: Mon) => (locale === "ja" && m.nameJp ? m.nameJp : m.name);

  function compare(m: Mon): Cell[] {
    if (!raw || !secret) return [];
    const [gStage, gOrder, gColor] = raw.stages[m.stage];
    const [, sOrder] = raw.stages[secret.stage];
    const [attr, attrColor] = raw.attributes[m.attribute];
    const stageContent = <Dot color={gColor} label={gStage} />;
    const stage: Cell =
      m.stage === secret.stage ? { state: "hit", content: stageContent }
        : gOrder === sOrder ? { state: "near", content: stageContent }
          : { state: "miss", dir: sOrder > gOrder ? "up" : "down", content: stageContent };
    const yearContent = <span className="font-display text-base font-semibold tabular-nums">{m.year ?? "?"}</span>;
    const year: Cell =
      m.year === secret.year ? { state: "hit", content: yearContent }
        : m.year === null || secret.year === null ? { state: "miss", content: yearContent }
          : { state: "miss", dir: secret.year > m.year ? "up" : "down", content: yearContent };
    const types = m.types.length ? <span className="line-clamp-2">{m.types.map((id) => raw.types[id]).join(", ")}</span> : "—";
    const famState = setState(m.families, secret.families);
    const families = m.families.length ? (
      <span className="flex flex-wrap justify-center gap-1">
        {m.families.map((id) => {
          const [name, abbr, color] = raw.families[id];
          return (
            <span key={id} title={name} className={cn("rounded-[4px] px-1.5 py-[3px] text-[11px] font-bold leading-none", famState === "miss" ? "ring-1 ring-white/30" : "bg-black/15")} style={famState === "miss" ? { background: color, color: ink(color) } : undefined}>
              {abbr}
            </span>
          );
        })}
      </span>
    ) : "—";
    return [
      stage,
      { state: m.attribute === secret.attribute ? "hit" : "miss", content: <Dot color={attrColor} label={attr} /> },
      { state: setState(m.types, secret.types), content: types },
      { state: famState, content: families },
      year,
    ];
  }

  const suggestions = useMemo(() => {
    const q = normalize(query);
    if (!q) return [];
    const taken = new Set(guesses);
    return pool
      .filter((m) => !taken.has(m.slug) && m.search.includes(q))
      .sort((a, b) => Number(!a.search.startsWith(q)) - Number(!b.search.startsWith(q)) || a.name.length - b.name.length)
      .slice(0, 8);
  }, [query, pool, guesses]);

  const closeness = (m: Mon) => compare(m).reduce((s, c) => s + (c.state === "hit" ? 2 : c.state === "near" ? 1 : 0), 0);
  const best = rows.length ? Math.max(...rows.map(closeness)) : null;

  useEffect(() => setActive(0), [query]);

  function finish(next: string[]) {
    if (!secret || day === null) return;
    const win = next.includes(secret.slug);
    if (!win && next.length < MAX_GUESSES) return;
    const prev = readStore(STATS_KEY, EMPTY_STATS);
    if (prev.last === day) return;
    const streak = win ? (prev.lastWin === day - 1 ? prev.streak + 1 : 1) : 0;
    const updated: Stats = {
      played: prev.played + 1,
      wins: prev.wins + (win ? 1 : 0),
      streak,
      best: Math.max(prev.best, streak),
      last: day,
      lastWin: win ? day : prev.lastWin,
    };
    writeStore(STATS_KEY, updated);
    setStats(updated);
  }

  function guess(m: Mon) {
    if (over || day === null || guesses.includes(m.slug)) return;
    const next = [...guesses, m.slug];
    setGuesses(next);
    writeStore(SAVE_KEY, { day, guesses: next, hint });
    setQuery("");
    setOpen(false);
    finish(next);
    input.current?.focus();
  }

  function showHint() {
    setHint(true);
    if (day !== null) writeStore(SAVE_KEY, { day, guesses, hint: true });
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!suggestions.length) return;
    if (e.key === "ArrowDown") setActive((a) => (a + 1) % suggestions.length);
    else if (e.key === "ArrowUp") setActive((a) => (a - 1 + suggestions.length) % suggestions.length);
    else if (e.key === "Enter") guess(suggestions[active]);
    else if (e.key === "Escape") setOpen(false);
    else return;
    e.preventDefault();
  }

  async function share() {
    if (!secret || day === null) return;
    const grid = rows
      .map((m) => compare(m).map((c) => (c.state === "miss" && c.dir ? (c.dir === "up" ? "🔼" : "🔽") : EMOJI[c.state])).join(""))
      .join("\n");
    const score = won ? `${rows.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
    const url = `https://www.digimondb.com${localizePath("/desafio", locale)}`;
    const text = `${t("Digimon do Dia")} #${day} · ${score}\n${grid}\n${url}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {}
  }

  if (failed) return <div className="card p-6 text-sm text-muted">{t("Não foi possível carregar o desafio. Tente recarregar a página.")}</div>;
  if (!secret || day === null) return <div className="card h-56 animate-pulse" aria-busy="true" />;

  const columns = [
    { label: t("Estágio"), icon: Layers },
    { label: t("Atributo"), icon: Hexagon },
    { label: t("Tipo"), icon: Tags },
    { label: t("Família"), icon: Flag },
    { label: t("Estreia"), icon: CalendarDays },
  ];
  const art = artSources(secret.image);
  const current = Math.min(rows.length + (over ? 0 : 1), MAX_GUESSES);

  return (
    <div className="space-y-5">
      <section className="card relative">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        </div>
        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
          <div className="plate relative mx-auto grid h-36 w-36 shrink-0 place-items-center overflow-hidden rounded-[10px] border border-line sm:mx-0">
            {over && art ? (
              <img src={art.thumb} alt={display(secret)} className="pop-in absolute inset-0 h-full w-full object-contain p-[8%]" />
            ) : hint && art ? (
              <img src={art.thumb} alt={t("Imagem borrada do Digimon secreto")} className="fade-in absolute inset-0 h-full w-full scale-110 object-contain p-[8%]" style={{ filter: "blur(7px) saturate(0.6)" }} />
            ) : (
              <span className="glow-pulse font-display text-7xl font-bold text-primary/70 select-none" aria-hidden="true">?</span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="space-y-1">
            <div className="flex items-center justify-between gap-3">
              <p className="label whitespace-nowrap">{t("Digimon do Dia")} #{day}</p>
              <div className="flex items-center gap-2">
                {streak > 0 && (
                  <button type="button" onClick={() => { setHelp(true); setLadder(true); }} className="rounded-full transition-transform hover:scale-105" aria-label={t("Evolução da sequência")}>
                    <span className="sm:hidden"><StreakBadge n={streak} compact /></span>
                    <span className="hidden sm:block"><StreakBadge n={streak} /></span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setHelp((h) => !h)}
                  aria-expanded={help}
                  className={cn("btn h-7 gap-1.5 rounded-full px-2.5 text-xs", help ? "btn-primary" : "btn-ghost")}
                >
                  <CircleHelp size={14} aria-hidden="true" />
                  {t("Como jogar")}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                {over ? (
                  <p className="font-display text-2xl font-semibold sm:text-3xl">
                    {won ? t("Você acertou!") : t("Não foi dessa vez")}
                  </p>
                ) : (
                  <p className="font-display text-2xl font-semibold sm:text-3xl">{t("Quem é esse Digimon?")}</p>
                )}
              </div>
              <div className="flex items-center gap-1" role="img" aria-label={t("Tentativa {n} de {max}", { n: current, max: MAX_GUESSES })}>
                {Array.from({ length: MAX_GUESSES }, (_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-2.5 w-2.5 rounded-full transition-colors",
                      i < rows.length ? (rows[i].slug === secret.slug ? "bg-emerald-500" : "bg-rose-500/80") : !over && i === rows.length ? "bg-primary ring-2 ring-primary/30" : "bg-fg/15",
                    )}
                  />
                ))}
              </div>
            </div>
            </div>

            {over ? (
              <div className="space-y-3">
                <p className="text-sm text-muted">
                  {won ? (
                    t("Você descobriu em {n} de {max} tentativas.", { n: rows.length, max: MAX_GUESSES })
                  ) : (
                    <>
                      {t("O Digimon de hoje era {name}.", { name: "\u0000" }).split("\u0000")[0]}
                      <Link href={`/digimon/${secret.slug}`} className="font-semibold text-fg hover:text-primary">{display(secret)}</Link>
                      {t("O Digimon de hoje era {name}.", { name: "\u0000" }).split("\u0000")[1]}
                    </>
                  )}
                </p>
                {won && (
                  <p className="font-display text-xl font-semibold">
                    <Link href={`/digimon/${secret.slug}`} className="hover:text-primary">{display(secret)}</Link>
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary h-10 gap-2 px-4" onClick={share}>
                    {copied ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />}
                    {copied ? t("Copiado!") : t("Compartilhar resultado")}
                  </button>
                  <Link href={`/digimon/${secret.slug}`} className="btn btn-ghost h-10 px-4">{t("Ver a página")}</Link>
                </div>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
                  <input
                    ref={input}
                    className="input h-12 w-full pl-11 text-base"
                    placeholder={t("Digite o nome de um Digimon...")}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    onKeyDown={onKey}
                    role="combobox"
                    aria-expanded={open && suggestions.length > 0}
                    aria-controls={listId}
                    aria-autocomplete="list"
                    autoComplete="off"
                  />
                  {open && suggestions.length > 0 && (
                    <ul id={listId} role="listbox" className="fade-in absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-[8px] border border-line bg-surface shadow-xl shadow-black/20">
                      {suggestions.map((m, i) => (
                        <li key={m.slug} role="option" aria-selected={i === active}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => guess(m)}
                            onMouseEnter={() => setActive(i)}
                            className={cn("flex w-full items-center gap-3 px-3 py-2 text-left text-sm", i === active && "bg-surface-2")}
                          >
                            <DigimonAvatar name={m.name} imageUrl={m.image} className="h-9 w-9 shrink-0" sizes="36px" />
                            <span className="min-w-0 flex-1 truncate font-medium">{display(m)}</span>
                            {locale !== "ja" && m.nameJp && <span className="truncate text-xs text-muted">{m.nameJp}</span>}
                            {best !== null && (closeness(m) > best ? (
                              <ArrowUp size={15} className="shrink-0 text-emerald-500" aria-label={t("Mais perto do secreto")} />
                            ) : (
                              <ArrowDown size={15} className="shrink-0 text-rose-500" aria-label={t("Mais longe do secreto")} />
                            ))}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex min-h-9 flex-wrap items-center justify-between gap-2 text-sm text-muted">
                  <span>{t("{n} de {max} tentativas", { n: rows.length, max: MAX_GUESSES })}</span>
                  {hint ? (
                    <span className="flex items-center gap-1.5"><Eye size={15} aria-hidden="true" />{t("Este é o Digimon de hoje, borrado.")}</span>
                  ) : misses >= HINT_AFTER ? (
                    <button type="button" className="btn btn-ghost h-9 gap-1.5 px-3 text-sm" onClick={showHint}>
                      <Eye size={15} aria-hidden="true" />
                      {t("Mostrar dica")}
                    </button>
                  ) : (
                    <span className="flex items-center gap-1.5"><Eye size={15} aria-hidden="true" />{t("Erros até a dica: {n}", { n: HINT_AFTER - misses })}</span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {over && (
          <div className="relative grid grid-cols-2 border-t border-line sm:grid-cols-4">
            <Stat icon={<Trophy size={15} className="text-muted" />} label={t("Vitórias")} value={`${stats.wins}/${stats.played}`} />
            <Stat icon={streak > 0 ? <StreakBadge n={streak} compact /> : null} label={t("Sequência")} value={streak > 0 ? "" : "0"} />
            <Stat icon={<Award size={15} className="text-muted" />} label={t("Melhor sequência")} value={String(stats.best)} />
            <Stat icon={<Timer size={15} className="text-muted" />} label={t("Próximo em")} value={countdown} />
          </div>
        )}
      </section>

      {help && (
        <section className="card rise-in p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">{t("Como jogar")}</h2>
            <button type="button" onClick={() => setHelp(false)} className="btn btn-ghost h-8 w-8 p-0" aria-label={t("Fechar")}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <HelpStep visual={<Target size={18} />}>{t("Todo dia há um Digimon secreto, o mesmo para todo mundo. Você tem {max} tentativas.", { max: MAX_GUESSES })}</HelpStep>
            <HelpStep visual={<span className="flex gap-0.5"><span className="h-3.5 w-3.5 rounded-[3px] bg-emerald-500" /><span className="h-3.5 w-3.5 rounded-[3px] bg-amber-400" /></span>}>
              {t("Verde: igual ao secreto. Amarelo: parecido (mesmo nível de estágio, ou parte dos tipos e famílias em comum).")}
            </HelpStep>
            <HelpStep visual={<span className="flex"><ArrowUp size={15} /><ArrowDown size={15} /></span>}>{t("As setas dizem se o estágio ou o ano de estreia do secreto é maior ou menor.")}</HelpStep>
            <HelpStep visual={<Eye size={18} />}>{t("Depois de {n} erros, você pode ver uma imagem borrada do Digimon.", { n: HINT_AFTER })}</HelpStep>
            <HelpStep visual={<DigimonAvatar name={STREAK_FORMS[0].name} imageUrl={STREAK_FORMS[0].image} sizes="48px" className="h-7 w-7 rounded-full!" />}>{t("Acerte em dias seguidos e sua sequência evolui: de Digitama até WarGreymon.")}</HelpStep>
            <HelpStep visual={<Timer size={18} />}>{t("Um novo Digimon aparece todo dia à meia-noite (horário de Brasília).")}</HelpStep>
          </ol>
          <StreakLadder n={streak} open={ladder} onToggle={() => setLadder((v) => !v)} className="mt-5 border-t border-line pt-4" />
        </section>
      )}

      {rows.length > 0 && (
          <div className="scroll-slim pb-2 max-md:overflow-x-auto max-md:overflow-y-hidden">
          <div className="min-w-[700px] space-y-1.5">
            <div className={cn(GRID, "px-0.5 pb-1")}>
              <span className="label">Digimon</span>
              {columns.map((c) => (
                <span key={c.label} className="label flex items-center justify-center gap-1.5">
                  <c.icon size={13} aria-hidden="true" />
                  {c.label}
                </span>
              ))}
            </div>
            {rows.map((m, r) => {
              const cells = compare(m);
              const right = m.slug === secret.slug;
              return (
                <div key={m.slug} className={GRID}>
                  <div className={cn("rise-in flex min-w-0 items-center gap-2.5 rounded-[8px] border bg-surface px-2 py-1.5", right ? "border-emerald-500/60" : "border-line")}>
                    <span className="w-4 shrink-0 text-center font-mono text-[11px] text-muted">{r + 1}</span>
                    <DigimonAvatar name={m.name} imageUrl={m.image} className="h-10 w-10 shrink-0" sizes="40px" />
                    <span className="truncate text-sm font-medium">{display(m)}</span>
                  </div>
                  {cells.map((c, i) => (
                    <div
                      key={i}
                      className={cn("pop-in relative flex min-h-[56px] items-center justify-center gap-1.5 rounded-[8px] border px-2 py-1.5 text-center text-[13px] font-medium leading-tight", CELL_STYLE[c.state])}
                      style={{ animationDelay: `${i * 90}ms` }}
                    >
                      {c.content}
                      {c.dir && (
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-black/10 dark:bg-white/10" title={c.dir === "up" ? t("O secreto é maior") : t("O secreto é menor")}>
                          {c.dir === "up" ? <ArrowUp size={13} aria-label={t("O secreto é maior")} /> : <ArrowDown size={13} aria-label={t("O secreto é menor")} />}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
          <Legend className={SWATCH.hit} label={t("Igual")} />
          <Legend className={SWATCH.near} label={t("Perto")} />
          <Legend className={SWATCH.miss} label={t("Diferente")} />
          <span className="flex items-center gap-1.5">
            <span className="flex h-4 items-center rounded-full bg-fg/10 px-1"><ArrowUp size={11} aria-hidden="true" /><ArrowDown size={11} aria-hidden="true" /></span>
            {t("Maior ou menor")}
          </span>
        </div>
      )}
    </div>
  );
}

function HelpStep({ visual, children }: { visual: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] bg-primary/10 text-primary" aria-hidden="true">{visual}</span>
      <p className="pt-1 text-sm leading-relaxed text-muted">{children}</p>
    </li>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-3.5 w-3.5 rounded-[4px] border", className)} aria-hidden="true" />
      {label}
    </span>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="border-line px-4 py-3 text-center [&:not(:first-child)]:border-l max-sm:[&:nth-child(3)]:border-l-0 max-sm:[&:nth-child(n+3)]:border-t">
      <div className="flex items-center justify-center gap-1.5 font-mono text-lg font-semibold tabular-nums">
        {icon}
        {value}
      </div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}
