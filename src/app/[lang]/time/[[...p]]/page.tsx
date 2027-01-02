import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { Plus, RotateCcw, X } from "lucide-react";
import { PX } from "@/components/pixel-icons";
import Link from "@/components/link";
import { db } from "@/lib/db";
import { Breadcrumbs, Container, Section } from "@/components/ui";
import { DigimonAvatar } from "@/components/digimon-avatar";
import { AttributeBadge, Pill, StageBadge } from "@/components/badges";
import { AttributeIcon } from "@/components/icons";
import { DigimonPickerNav } from "@/components/digimon-picker-nav";
import { EmptyState } from "@/components/digimon-card";
import { Radar } from "@/components/digimon-stats";
import { ELEMENTS, TEAM_GAMES, elementList, gameByCode, gameCode, statScorer, statsKey } from "@/lib/game-stats";
import { cn, paramList } from "@/lib/utils";
import { decodeTeam, encodeTeam } from "@/lib/team-code";
import { ROUTE_GAMES } from "@/lib/evolution-route";
import { localizePath } from "@/i18n/config";
import { getI18n, localeFromParams } from "@/i18n/server";
import { CopyLink } from "../copy-link";

type Props = { params: Promise<{ lang: string; p?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function readTeam({ params, searchParams }: Props) {
  const parts = (await params).p ?? [];
  const sp = await searchParams;
  const game = gameByCode(TEAM_GAMES, parts[0]) ?? TEAM_GAMES.find((g) => g.key === sp.jogo) ?? TEAM_GAMES[0];
  const legacy = [...new Set(paramList(sp.time).map((s) => s.slice(0, 80)))].slice(0, MAX);
  return { game, numbers: decodeTeam(parts[1], MAX), legacy };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  await localeFromParams(props.params);
  const { t, dn, locale } = await getI18n();
  const { game, numbers } = await readTeam(props);
  const base = (await props.params).p?.length
    ? { title: t("Montar time em {game}", { game: game.short }), description: t("Monte um time de até 6 Digimon de {game} e veja status, atributos e fraquezas do grupo.", { game: game.name }) }
    : { title: t("Montar time"), description: t("Monte um time de até 6 Digimon e veja status, atributos e fraquezas do grupo em cada jogo.") };
  if (!numbers.length) return base;
  const found = await db.digimon.findMany({ where: { number: { in: numbers } }, select: { number: true, name: true, nameJp: true } });
  const team = numbers.map((n) => found.find((d) => d.number === n)).filter((d): d is NonNullable<typeof d> => !!d);
  if (!team.length) return base;
  const title = t("Time em {game}", { game: game.short });
  const description = team.map((d) => dn(d)).join(", ");
  const image = { url: `/og/time/${locale}/${gameCode(game.key)}/${encodeTeam(team.map((d) => d.number))}.png`, width: 1200, height: 630, alt: `${title}: ${description}` };
  return {
    title: `${title}: ${description}`,
    description: base.description,
    openGraph: { type: "website", siteName: "Digimon Database", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

const MAX = 6;
const TRIANGLE = ["vaccine", "data", "virus"];
const BEATS: Record<string, string> = { vaccine: "virus", virus: "data", data: "vaccine" };
const TRIANGLE_GAMES = new Set(["cyber-sleuth", "hackers-memory", "time-stranger"]);
const PRESETS: [string, string[]][] = [
  ["Parceiros de Adventure", ["agumon", "gabumon", "piyomon", "tentomon", "palmon", "gomamon"]],
  ["Cavaleiros Reais", ["omegamon", "dukemon", "alphamon", "ulforce-v-dramon", "magnamon", "examon"]],
  ["Senhores Demônios", ["lucemon", "demon", "leviamon", "lilithmon", "barbamon", "beelzebumon"]],
  ["Parceiros de Tamers", ["guilmon", "terriermon", "renamon", "impmon"]],
];

const teamHref = (numbers: number[], game: string) => `/time/${gameCode(game)}${numbers.length ? `/${encodeTeam(numbers)}` : ""}`;

type Mark = "good" | "bad" | null;

export default async function TeamPage(props: Props) {
  await localeFromParams(props.params);
  const { t, ln, dn, dnAlt } = await getI18n();
  const { game, numbers, legacy } = await readTeam(props);
  if (legacy.length) {
    const old = await db.digimon.findMany({ where: { slug: { in: legacy } }, select: { slug: true, number: true } });
    const moved = legacy.map((s) => old.find((d) => d.slug === s)?.number).filter((n): n is number => !!n);
    permanentRedirect(localizePath(teamHref(moved, game.key), (await getI18n()).locale));
  }

  const [found, pool, attributes, examples] = await Promise.all([
    numbers.length
      ? db.digimon.findMany({
          where: { number: { in: numbers } },
          select: {
            id: true, number: true, slug: true, name: true, nameJp: true, imageUrl: true,
            stage: { select: { name: true, slug: true, color: true } },
            attribute: { select: { name: true, nameJp: true, slug: true, color: true } },
            gameStats: { where: { game: statsKey(game) } },
          },
        })
      : Promise.resolve([]),
    numbers.length ? db.gameStats.findMany({ where: { game: statsKey(game) }, select: { game: true, hp: true, mp: true, atk: true, def: true, spi: true, spd: true, apt: true } }) : Promise.resolve([]),
    db.attribute.findMany({ select: { slug: true, name: true, nameJp: true, color: true } }),
    numbers.length ? Promise.resolve([]) : db.digimon.findMany({ where: { slug: { in: PRESETS.flatMap(([, s]) => s) } }, select: { number: true, slug: true, name: true, nameJp: true, imageUrl: true } }),
  ]);

  const team = numbers.map((n) => found.find((d) => d.number === n)).filter((d): d is NonNullable<typeof d> => !!d);
  type Member = (typeof team)[number];
  const teamNumbers = team.map((d) => d.number);
  const routeGame = ROUTE_GAMES.some((g) => g.key === game.key);
  const statsOf = (d: Member) => d.gameStats[0];
  const withStats = team.filter((d) => statsOf(d));
  const scorer = statScorer(pool);
  const attrLabel = (slug: string) => {
    const a = attributes.find((x) => x.slug === slug);
    return a ? ln(a).split(" (")[0] : slug;
  };
  const elementLabel = (e: string) => t(ELEMENTS[e]?.[0] ?? e);

  const statRows = game.stats.map(([k, abbr, label]) => {
    const vals = withStats.map((d) => statsOf(d)[k]).filter((v): v is number => v !== null);
    if (!vals.length) return null;
    const avg = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
    return { k, abbr, label, avg, best: Math.max(...vals), rank: Math.round(scorer.percentile(statsKey(game), k, avg)) };
  }).filter((r): r is NonNullable<typeof r> => !!r);
  const strongest = statRows.length ? statRows.reduce((a, b) => (b.rank > a.rank ? b : a)) : null;
  const weakest = statRows.length > 1 ? statRows.reduce((a, b) => (b.rank < a.rank ? b : a)) : null;

  const matrix: { key: string; head: React.ReactNode; marks: Mark[] }[] = [];
  if (TRIANGLE_GAMES.has(game.key)) {
    TRIANGLE.forEach((enemy) => {
      matrix.push({
        key: enemy,
        head: <><AttributeIcon slug={enemy} name="" size={16} /><span>{attrLabel(enemy)}</span></>,
        marks: team.map((d) => (d.attribute && BEATS[d.attribute.slug] === enemy ? "good" : d.attribute && BEATS[enemy] === d.attribute.slug ? "bad" : null)),
      });
    });
  }
  const elementKeys = Object.keys(ELEMENTS).filter((e) => withStats.some((d) => [...elementList(statsOf(d).strong), ...elementList(statsOf(d).weak)].includes(e)));
  elementKeys.forEach((e) => {
    matrix.push({
      key: e,
      head: <Pill color={ELEMENTS[e][1]}>{elementLabel(e)}</Pill>,
      marks: team.map((d) => {
        const s = statsOf(d);
        if (!s) return null;
        return elementList(s.strong).includes(e) ? "good" : elementList(s.weak).includes(e) ? "bad" : null;
      }),
    });
  });
  const tally = (m: Mark[], k: Mark) => m.filter((x) => x === k).length;
  const holes = matrix.filter((r) => tally(r.marks, "bad") >= 2 && tally(r.marks, "good") === 0);
  const rowLabel = (key: string) => (TRIANGLE.includes(key) ? attrLabel(key) : elementLabel(key));

  const memberHead = (d: Member) => (
    <th key={d.id} scope="col" className="px-2 py-2 text-center text-xs font-semibold">
      <span title={dn(d)} className="mx-auto block max-w-24 truncate">{dn(d)}</span>
    </th>
  );

  const visible = Math.min(team.length + 1, MAX);
  const pickerWide = team.length < MAX && team.length % 2 === 0;
  const corners = (i: number) =>
    cn(
      i === 0 && "rounded-tl-[7px] lg:rounded-bl-[7px]",
      i === 0 && team.length === 0 && "max-sm:rounded-tr-[7px]",
      i === 1 && "max-sm:rounded-tr-[7px]",
      i === 2 && "sm:max-lg:rounded-tr-[7px]",
      i === 3 && "sm:max-lg:rounded-bl-[7px]",
      i === 5 && "sm:rounded-br-[7px] lg:rounded-tr-[7px]",
      pickerWide ? i === visible - 1 && "max-sm:rounded-b-[7px]" : i === visible - 2 ? "max-sm:rounded-bl-[7px]" : i === visible - 1 && "max-sm:rounded-br-[7px]",
    );

  const filled = (d: Member, i: number) => (
    <li key={d.id} className={cn("group fade-in relative flex flex-col items-center overflow-hidden border-b border-r border-line px-3 pb-4 pt-5 text-center", corners(i))}>
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px]" style={{ background: d.stage?.color ?? "var(--line)" }} />
      <Link
        href={teamHref(teamNumbers.filter((n) => n !== d.number), game.key)}
        scroll={false}
        aria-label={t("Remover {name}", { name: dn(d) })}
        title={t("Remover {name}", { name: dn(d) })}
        className="absolute right-1.5 top-2.5 z-10 rounded-md p-1 text-muted transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <X size={14} aria-hidden="true" />
      </Link>
      <Link href={`/digimon/${d.slug}`} className="flex w-full flex-col items-center">
        <DigimonAvatar name={dn(d)} imageUrl={d.imageUrl} sizes="96px" className="h-20 w-20" />
        <span className="mt-2.5 w-full truncate font-display text-[15px] font-bold tracking-tight group-hover:text-primary">{dn(d)}</span>
        {dnAlt(d) && <span className="w-full truncate font-jp text-[11px] text-muted">{dnAlt(d)}</span>}
      </Link>
      <span className="mt-2 flex flex-wrap justify-center gap-1">
        <StageBadge stage={d.stage} link={false} />
        <AttributeBadge attribute={d.attribute} link={false} />
      </span>
      {!statsOf(d) && <span className="mt-2 text-[11px] text-muted">{t("Sem status em {game}.", { game: game.short })}</span>}
      {routeGame && (
        <Link href={`/rota/${gameCode(game.key)}/-/${d.slug}`} className="mt-auto inline-flex items-center gap-1 rounded-md px-1.5 pt-3 text-[11px] font-medium text-muted transition-colors hover:text-primary">
          <PX.route size={12} aria-hidden="true" />
          {t("Como conseguir")}
        </Link>
      )}
    </li>
  );

  const empty = (i: number) => {
    const next = i === team.length;
    return (
      <li key={`slot-${i}`} className={cn("flex-col items-center justify-center gap-3 border-b border-r border-line px-3 py-5", corners(i), next ? cn("flex sm:col-span-1", team.length % 2 === 0 && "col-span-2") : "hidden sm:flex")}>
        <span aria-hidden="true" className={cn("flex h-20 w-20 items-center justify-center rounded-[4px] border-2 border-dashed border-line text-muted", !next && "opacity-50")}>
          <Plus size={20} />
        </span>
        {next ? (
          <div className="w-full max-w-60">
            <DigimonPickerNav code path={["time", gameCode(game.key), `${encodeTeam(teamNumbers)}*`]} placeholder={t("Buscar Digimon...")} />
          </div>
        ) : (
          <span className="label opacity-60">{t("Vaga livre")}</span>
        )}
      </li>
    );
  };

  const fact = (label: string, value: React.ReactNode) => (
    <span className="whitespace-nowrap">
      <span className="text-muted">{label}</span> <strong className="font-semibold">{value}</strong>
    </span>
  );

  return (
    <div>
      <section className="border-b border-line">
        <Container className="py-8 md:py-10">
          <Breadcrumbs items={[[null, t("Montar time")]]} />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-balance text-3xl font-bold tracking-tight [word-break:auto-phrase] sm:text-4xl">{(await props.params).p?.length ? t("Montar time em {game}", { game: game.short }) : t("Montar time")}</h1>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{t("Escolha um jogo e até 6 Digimon. O time fica salvo no link, então dá para compartilhar.")}</p>
            </div>
            <nav aria-label={t("Jogo")} className="inline-flex max-w-full flex-wrap rounded-[7px] border border-line bg-bg p-0.5">
              {TEAM_GAMES.map((g) => (
                <Link
                  key={g.key}
                  href={teamHref(teamNumbers, g.key)}
                  scroll={false}
                  title={g.name}
                  aria-current={g.key === game.key ? "page" : undefined}
                  className={cn("rounded-[5px] px-3 py-1 text-[13px] font-medium transition-colors", g.key === game.key ? "bg-primary text-primary-fg" : "text-muted hover:text-fg")}
                >
                  {g.short}
                </Link>
              ))}
            </nav>
          </div>

          <div className="card mt-8">
            <ul aria-label={t("Montar time")} className="-mb-px -mr-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: MAX }, (_, i) => (team[i] ? filled(team[i], i) : empty(i)))}
            </ul>
          </div>

          {team.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              {fact(t("Membros"), `${team.length}/${MAX}`)}
              {strongest && fact(t("Ponto forte"), `${strongest.abbr} · ${strongest.rank}`)}
              {weakest && fact(t("Ponto fraco"), `${weakest.abbr} · ${weakest.rank}`)}
              {holes.length > 0 && (
                <span className="flex items-center gap-1.5 font-medium text-rose-500">
                  <PX.warning size={14} aria-hidden="true" />
                  {t("Fraqueza em comum: {list}", { list: holes.map((r) => rowLabel(r.key)).join(", ") })}
                </span>
              )}
              <span className="flex gap-2 sm:ml-auto">
                <CopyLink />
                <Link href={teamHref([], game.key)} className="btn btn-ghost h-8 px-3 text-[13px]">
                  <RotateCcw size={14} aria-hidden="true" />
                  {t("Limpar time")}
                </Link>
              </span>
            </div>
          )}
        </Container>
      </section>

      <Container className="space-y-14 py-10">
        {team.length === 0 ? (
          <Section title={t("Times prontos")} description={t("Comece por um destes times ou busque qualquer Digimon acima.")}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {PRESETS.map(([title, s]) => {
                const mons = s.map((slug) => examples.find((m) => m.slug === slug)).filter((m): m is NonNullable<typeof m> => !!m);
                return (
                  <Link key={title} href={teamHref(mons.map((m) => m.number), game.key)} className="card group flex flex-col gap-4 p-4 transition-colors hover:border-primary/70">
                    <span className="flex items-center pl-1">
                      {mons.map((m, i) => (
                        <span key={m.slug} className="relative -ml-5 transition-[margin] duration-500 ease-out first:ml-0 group-hover:-ml-3 group-hover:first:ml-0 motion-reduce:transition-none" style={{ zIndex: mons.length - i }}>
                          <DigimonAvatar name={dn(m)} imageUrl={m.imageUrl} className="h-14 w-14 ring-2 ring-surface" />
                        </span>
                      ))}
                    </span>
                    <span>
                      <span className="block font-brand text-lg font-semibold leading-tight group-hover:text-primary">{t(title)}</span>
                      <span className="mt-1 block truncate font-mono text-[10.5px] uppercase tracking-wider text-muted">{t("{n} Digimon", { n: mons.length })}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </Section>
        ) : (
          <>
            <Section
              title={t("Status do time em {game}", { game: game.short })}
              description={game.data
                ? t("Números do nível inicial em {game}. São os mesmos do Cyber Sleuth, porque os dois jogos dividem o elenco.", { game: game.name })
                : t("Números do nível inicial em {game}. Cada jogo tem os seus, então eles não valem para outros jogos.", { game: game.name })}
            >
              {statRows.length ? (
                <div className="card grid items-center gap-x-8 gap-y-6 p-5 md:p-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
                  <div>
                    <Radar values={statRows.map((r) => r.rank)} labels={statRows.map((r) => [r.abbr, t(r.label)])} title={t("Nota do time")} />
                    <p className="mt-4 text-center text-xs leading-relaxed text-muted">{t("Nota do time de 0 a 100: quanto a média supera os Digimon de {game}. 50 é a média.", { game: game.short })}</p>
                  </div>
                  <div className="min-w-0">
                    <div className="scroll-slim overflow-x-auto">
                      <table className="w-full min-w-[30rem] border-collapse text-sm">
                        <caption className="sr-only">{t("Status do time em {game}", { game: game.short })}</caption>
                        <thead>
                          <tr className="border-b border-line">
                            <th scope="col" className="py-2 pr-3 text-left"><span className="label">{t("Status")}</span></th>
                            {team.map(memberHead)}
                            <th scope="col" className="py-2 pl-3 text-right"><span className="label">{t("Média")}</span></th>
                            <th scope="col" className="py-2 pl-3 text-right"><span className="label">{t("Nota")}</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {statRows.map((r) => (
                            <tr key={r.k} className="border-b border-line/60 last:border-0">
                              <th scope="row" className="whitespace-nowrap py-2.5 pr-3 text-left font-normal">
                                <span className="font-brand text-xs font-bold">{r.abbr}</span>
                                <span className="ml-2 hidden text-xs text-muted sm:inline">{t(r.label)}</span>
                              </th>
                              {team.map((d) => {
                                const v = statsOf(d)?.[r.k] ?? null;
                                const top = v !== null && withStats.length > 1 && v === r.best;
                                return (
                                  <td key={d.id} className={cn("px-2 py-2.5 text-center font-mono text-[13px] tabular-nums", v === null ? "text-muted/70" : top ? "font-semibold text-primary" : "text-muted")}>
                                    {v ?? "—"}
                                  </td>
                                );
                              })}
                              <td className="py-2.5 pl-3 text-right font-mono text-[13px] font-semibold tabular-nums">{r.avg}</td>
                              <td className="py-2.5 pl-3 text-right font-mono text-[13px] tabular-nums">{r.rank}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {withStats.length > 1 && <p className="mt-3 text-xs text-muted">{t("Em destaque, o melhor do time em cada status.")}</p>}
                  </div>
                </div>
              ) : (
                <EmptyState>{t("Nenhum Digimon do time tem status em {game}. Troque o jogo acima ou adicione outros.", { game: game.short })}</EmptyState>
              )}
            </Section>

            {matrix.length > 0 && (
              <Section
                title={t("Vantagens e fraquezas")}
                description={TRIANGLE_GAMES.has(game.key)
                  ? t("Vacina vence Vírus, Vírus vence Dados e Dados vence Vacina. Livre e os outros são neutros.")
                  : t("Elementos a que cada Digimon resiste ou é fraco neste jogo.")}
              >
                <div className="card overflow-hidden">
                  <div className="scroll-slim overflow-x-auto">
                    <table className="w-full min-w-[30rem] border-collapse text-sm">
                      <caption className="sr-only">{t("Vantagens e fraquezas")}</caption>
                      <thead>
                        <tr className="border-b border-line bg-surface-2/40">
                          <th scope="col" className="px-5 py-2 text-left"><span className="label">{TRIANGLE_GAMES.has(game.key) ? t("Contra") : t("Elemento")}</span></th>
                          {team.map(memberHead)}
                          <th scope="col" className="px-5 py-2 text-right"><span className="label">{t("Saldo")}</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {matrix.map((r) => {
                          const net = tally(r.marks, "good") - tally(r.marks, "bad");
                          const hole = holes.includes(r);
                          return (
                            <tr key={r.key} className="border-b border-line/60 last:border-0">
                              <th scope="row" className="whitespace-nowrap px-5 py-2 text-left font-medium">
                                <span className="flex items-center gap-2">
                                  {r.head}
                                  {hole && <PX.warning size={14} aria-label={t("Fraqueza em comum")} className="text-rose-500" />}
                                </span>
                              </th>
                              {r.marks.map((m, i) => (
                                <td key={team[i].id} className="px-2 py-2 text-center">
                                  {m ? (
                                    <span className={cn("inline-block min-w-14 rounded-[5px] px-2 py-0.5 text-xs font-semibold", m === "good" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/15 text-rose-600 dark:text-rose-400")}>
                                      {m === "good" ? t("Forte") : t("Fraco")}
                                    </span>
                                  ) : (
                                    <span className="text-muted/50">·</span>
                                  )}
                                </td>
                              ))}
                              <td className={cn("px-5 py-2 text-right font-mono text-[13px] font-semibold tabular-nums", net > 0 ? "text-emerald-600 dark:text-emerald-400" : net < 0 ? "text-rose-600 dark:text-rose-400" : "text-muted")}>
                                {net > 0 ? `+${net}` : net}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">{t("Saldo = quantos levam vantagem menos quantos ficam fracos.")}</p>
              </Section>
            )}
          </>
        )}
      </Container>
    </div>
  );
}
