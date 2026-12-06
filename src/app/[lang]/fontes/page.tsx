import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "@/components/link";
import { Carousel } from "@/components/carousel";
import { Pill } from "@/components/badges";
import { Logo } from "@/components/logo";
import { db } from "@/lib/db";
import { compiledData } from "@/lib/compiled";
import { Container, PageHeader, Section } from "@/components/ui";
import { EvolutionKindGlyph } from "@/components/evolution-kind-glyph";
import { EVOLUTION_KINDS, EVOLUTION_KIND_KEYS, REVIEW_STATUSES, SOURCE_KINDS, STATUSES, STATUS_KEYS, type SourceKind } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { getI18n, localeFromParams } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t("Fontes e confiabilidade") };
}

const MEDIA_SOURCE_PREFIX = "Wikimon — ";
const OWN_SOURCES = ["Wikimon — evoluções por obra"];
const KIND_PRIORITY = Object.keys(SOURCE_KINDS);

const SOURCE_COLORS: Record<string, string> = {
  "Digimon Reference Book (Digimon Web)": "#d4202c",
  Wikimon: "#2f6fb3",
  SydMontague: "#0f766e",
  Tamerdex: "#7c3aed",
  DigiKidult: "#ea580c",
  "r/Digimon": "#ff4500",
  StrategyWiki: "#64748b",
  "Digimon ReArise Wiki": "#d6246e",
  linkwrighton: "#1d4ed8",
};

const LINE: Record<string, { dash?: string; label: string }> = {
  official: { label: "Linha contínua" },
  media: { label: "Linha contínua" },
  community: { dash: "2 4", label: "Linha pontilhada" },
  unconfirmed: { dash: "6 4", label: "Linha tracejada" },
};

function TableHead({ cols, className }: { cols: string[]; className: string }) {
  return (
    <div className={cn("hidden gap-4 border-b border-line bg-surface-2/60 px-4 py-2 font-mono text-[10.5px] uppercase tracking-wider text-muted sm:grid", className)}>
      {cols.map((c, i) => (
        <span key={c} className={i > 1 ? "text-right" : undefined}>{c}</span>
      ))}
    </div>
  );
}

function Marker({ color }: { color: string }) {
  return <span className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />;
}

export default async function SourcesPage({ params }: { params: Promise<{ lang: string }> }) {
  await localeFromParams(params);
  const { t, td, ln, num } = await getI18n();
  const [sources, mediaSources, review, data] = await Promise.all([
    db.source.findMany({ where: { NOT: { title: { startsWith: MEDIA_SOURCE_PREFIX } } }, orderBy: { id: "asc" } }),
    db.source.count({ where: { title: { startsWith: MEDIA_SOURCE_PREFIX, notIn: OWN_SOURCES } } }),
    db.digimon.groupBy({ by: ["reviewStatus"], _count: { _all: true } }),
    compiledData(),
  ]);
  const ranked = [...sources].sort((a, b) => KIND_PRIORITY.indexOf(a.kind) - KIND_PRIORITY.indexOf(b.kind) || a.id - b.id);
  const reviewCount = (k: string) => review.find((r) => r.reviewStatus === k)?._count._all ?? 0;
  const gamesBy = new Map<string, string[]>();
  const short = (name: string) =>
    name
      .replace(/^(Digimon Story|Digimon World|Digital Monster):\s*/, "")
      .replace(/^.* – /, "")
      .replace(/:.*$/, "");
  for (const g of data.games) for (const b of g.bases) gamesBy.set(b, [...(gamesBy.get(b) ?? []), short(ln(g.media))]);
  const compiled: [string, number][] = [
    [t("Classificação (nível, atributo e tipo)"), data.classification],
    [t("Golpes"), data.attacks],
    [t("Ligações da árvore evolutiva"), data.edges],
    [t("Evoluções nos jogos"), data.contexts],
    [t("Requisitos de evolução"), data.requirements],
  ];
  const term = (s: string) => t(s).replace(/[:：]\s*$/, "");

  type Src = (typeof sources)[number];
  const link = (s: Src) => (s.url && !s.url.startsWith("/") ? s.url : null);
  const ownSource = ranked.find((s) => s.kind === "own");
  const references = ranked.filter((s) => s.kind !== "own" && s.kind !== "community");
  const guides = ranked.filter((s) => s.kind === "community");
  const guideName = (s: Src) => s.title.match(/\(([^()]+)\)\s*$/)?.[1] ?? s.title;

  const toc: [string, string][] = [
    ["confiabilidade", t("Níveis de confiabilidade")],
    ["revisao", t("Revisão dos registros")],
    ["compilacao", t("Como a equipe compila")],
    ["tipos", t("Linhas da árvore evolutiva")],
    ["fontes", t("Fontes cadastradas")],
  ];

  const rules: [string, string][] = [
    [term("Informação de mídia:"), t("“Específica da mídia” é sempre acompanhada da obra (jogo, anime, filme, mangá, V-Pet ou card game) em que vale. Regras de um jogo nunca são apresentadas como universais.")],
    [term("Comunidade:"), t("linhas evolutivas criadas por fãs ficam ocultas por padrão nas árvores e são exibidas com linha pontilhada quando ativadas.")],
    [term("Campos vazios:"), t("quando não há fonte confiável, o campo aparece como “Não documentado”.")],
  ];

  return (
    <div>
      <PageHeader crumbs={[[null, t("Fontes e confiabilidade")]]} eyebrow={t("Regra fundamental")} title={t("Fontes e confiabilidade")}
        subtitle={t("Esta wiki não inventa informações para preencher páginas. Cada dado indica de onde vem e em que contexto vale.")} />
      <Container className="py-10">
        <div className="grid gap-10 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-14">
          <nav aria-label={t("Nesta página")} className="hidden lg:block">
            <div className="sticky top-24">
              <div className="label mb-3">{t("Nesta página")}</div>
              <ul className="space-y-1 border-l border-line text-sm">
                {toc.map(([id, label]) => (
                  <li key={id}>
                    <a href={`#${id}`} className="-ml-px block border-l-2 border-transparent py-1 pl-3 text-muted transition-colors hover:border-primary hover:text-fg">{label}</a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <div className="holo min-w-0 space-y-14">
            <Section id="confiabilidade" title={t("Níveis de confiabilidade")}>
              <div className="holo-box rounded-[8px]">
                <TableHead cols={[t("Nível"), t("Significado"), t("Na árvore")]} className="grid-cols-[170px_minmax(0,1fr)_150px]" />
                {STATUS_KEYS.map((k) => {
                  const s = STATUSES[k];
                  return (
                    <div key={k} className="holo-cell grid gap-1.5 border-b border-line px-4 py-3.5 last:border-0 sm:grid-cols-[170px_minmax(0,1fr)_150px] sm:items-center sm:gap-4">
                      <span className="flex items-center gap-2.5 text-sm font-semibold"><Marker color={s.color} />{t(s.label)}</span>
                      <span className="text-sm text-muted">{t(s.long)}</span>
                      <span className="flex items-center gap-2 text-xs text-muted sm:justify-end">
                        <svg width="32" height="6" aria-hidden="true" className="shrink-0"><line x1="0" y1="3" x2="32" y2="3" stroke="currentColor" strokeWidth="2" strokeDasharray={LINE[k].dash} /></svg>
                        {t(LINE[k].label)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <h3 className="mb-1 mt-8 text-sm font-semibold">{t("Regras de exibição")}</h3>
              <dl className="divide-y divide-line border-y border-line">
                {rules.map(([dt, dd]) => (
                  <div key={dt} className="grid gap-1 py-3 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-4">
                    <dt className="text-sm font-medium">{dt}</dt>
                    <dd className="text-sm text-muted first-letter:uppercase">{dd}</dd>
                  </div>
                ))}
              </dl>
            </Section>

            <Section id="revisao" title={t("Revisão dos registros")}>
              <div className="holo-box holo-tl rounded-[8px]">
                <TableHead cols={[t("Status"), t("Significado"), "Digimon"]} className="grid-cols-[170px_minmax(0,1fr)_100px]" />
                {Object.entries(REVIEW_STATUSES).map(([k, s]) => {
                  const n = reviewCount(k);
                  return (
                    <div key={k} className="holo-cell grid gap-1.5 border-b border-line px-4 py-3.5 last:border-0 sm:grid-cols-[170px_minmax(0,1fr)_100px] sm:items-center sm:gap-4">
                      <span className="flex items-center gap-2.5 text-sm font-semibold"><Marker color={s.color} />{t(s.label)}</span>
                      <span className="text-sm text-muted">{t(s.long)}</span>
                      <span className={cn("font-mono text-sm tabular-nums sm:text-right", n ? "text-fg" : "text-muted")}>{num(n)}</span>
                    </div>
                  );
                })}
              </div>
            </Section>

            <Section id="compilacao" title={t("Como a equipe compila")} description={t("Um dado passa para a Digimon Database quando aparece igual em duas fontes independentes. As fontes de origem continuam creditadas em cada registro.")}>
              <div className="holo-box holo-bl holo-grid grid gap-px rounded-[8px] sm:grid-cols-5">
                {compiled.map(([label, n]) => (
                  <div key={label} className="holo-cell px-4 py-3">
                    <div className="font-mono text-lg font-semibold tabular-nums">{num(n)}</div>
                    <div className="text-xs text-muted">{label}</div>
                  </div>
                ))}
              </div>
              <Link href="/fontes/compilacao" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                {t("Ver o que foi cruzado em cada jogo")} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </Section>

            <Section id="tipos" title={t("Linhas da árvore evolutiva")} description={t("Cada conexão da árvore tem um tipo. As especiais aparecem destacadas e coloridas.")}>
              <div className="holo-box holo-tr holo-grid grid gap-px rounded-[8px] sm:grid-cols-2">
                {EVOLUTION_KIND_KEYS.map((k) => {
                  const v = EVOLUTION_KINDS[k];
                  return (
                    <div key={k} className={cn("holo-cell group flex items-start gap-3 px-4 py-3", k === "normal" && "sm:col-span-2")}>
                      <EvolutionKindGlyph kind={k} color={v.color} className="mt-0.5 h-6 w-10 shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{t(v.label)}</span>
                        <span className="block text-xs text-muted">{t(v.description)}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </Section>

            <Section id="fontes" title={t("Fontes cadastradas")}>
              {ownSource && (
                <div className="holo-box holo-tr flex flex-col gap-4 rounded-[10px] p-5 sm:flex-row sm:items-center">
                  <Logo size={64} />
                  <div className="min-w-0">
                    <div className="label mb-1 text-primary">{t("Compilado pela equipe")}</div>
                    <div className="font-display text-xl font-semibold">{ownSource.title}</div>
                    {ownSource.notes && <p className="mt-1.5 max-w-2xl text-sm text-muted">{td(ownSource.notes)}</p>}
                    <Link href="/fontes/compilacao" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                      {t("Ver o que foi cruzado em cada jogo")} <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
              <div className="mt-8">
                <Carousel title={<h3 className="text-sm font-semibold">{t("Referências")}</h3>}>
                  {[...references, ...guides].map((s, i) => {
                    const name = s.kind === "community" ? guideName(s) : s.title;
                    const color = SOURCE_COLORS[name] ?? "var(--muted)";
                    const kind = s.kind === "community" ? t("Guia de jogador") : s.kind === "wikimon" ? t("Wiki") : t("Oficial");
                    const games = gamesBy.get(name) ?? [];
                    const url = link(s);
                    const body = (
                      <>
                        <span className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-wider text-muted">
                            <Marker color={color} />
                            {kind}
                          </span>
                          {url && <ArrowUpRight size={14} aria-hidden="true" className="shrink-0 text-muted transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--holo)]" />}
                        </span>
                        <span className="block font-brand text-lg font-semibold leading-tight transition-colors duration-300 group-hover:text-[var(--holo)]">{name}</span>
                        {s.notes && <span className="line-clamp-3 text-sm text-muted">{td(s.notes)}</span>}
                        {s.kind === "wikimon" && s.title === "Wikimon" && mediaSources > 0 && <span className="text-xs text-muted">{t("Inclui {n} páginas de obras específicas do Wikimon.", { n: num(mediaSources) })}</span>}
                        {games.length > 0 && (
                          <span className="mt-auto flex flex-wrap gap-1.5 pt-1">
                            {games.slice(0, 3).map((g) => (
                              <Pill key={g} color={color}>{g}</Pill>
                            ))}
                            {games.length > 3 && <Pill>+{games.length - 3}</Pill>}
                          </span>
                        )}
                      </>
                    );
                    const cls = "holo-panel holo-in group flex w-[260px] shrink-0 snap-start flex-col gap-2.5 p-4";
                    const style = { "--c": color, animationDelay: `${i * 50}ms` } as React.CSSProperties;
                    return url ? (
                      <a key={s.id} href={url} target="_blank" rel="noreferrer" className={cls} style={style}>{body}</a>
                    ) : (
                      <div key={s.id} className={cls} style={style}>{body}</div>
                    );
                  })}
                </Carousel>
              </div>
            </Section>
          </div>
        </div>
      </Container>
    </div>
  );
}
