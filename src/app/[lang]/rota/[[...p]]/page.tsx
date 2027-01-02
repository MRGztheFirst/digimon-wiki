import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeftRight, ArrowRight, ChevronRight, RotateCcw, X } from "lucide-react";
import { PX } from "@/components/pixel-icons";
import Link from "@/components/link";
import { db } from "@/lib/db";
import { Breadcrumbs, Container, Section } from "@/components/ui";
import { DigimonAvatar } from "@/components/digimon-avatar";
import { Pill, StageBadge } from "@/components/badges";
import { DigimonPickerNav } from "@/components/digimon-picker-nav";
import { EmptyState } from "@/components/digimon-card";
import { EvolutionSources } from "@/components/evolution-sources";
import { EVOLUTION_KINDS, type EvolutionKind } from "@/lib/constants";
import { TEAM_GAMES, gameByCode, gameCode } from "@/lib/game-stats";
import { ROUTE_GAMES, ROUTE_PRESETS, findReach, findRoutes, findStarts, loadRouteEdges, type RouteStep } from "@/lib/evolution-route";
import { cn } from "@/lib/utils";
import { encodeTeam } from "@/lib/team-code";
import { titleName } from "@/lib/seo";
import { getI18n, localeFromParams } from "@/i18n/server";
import { CopyLink } from "../../time/copy-link";

type Props = { params: Promise<{ lang: string; p?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function readRoute({ params, searchParams }: Props) {
  const parts = ((await params).p ?? []).map((s) => decodeURIComponent(s).slice(0, 80));
  const sp = await searchParams;
  const game = gameByCode(ROUTE_GAMES, parts[0]) ?? ROUTE_GAMES[0];
  const slot = (v: string | undefined) => (v && v !== EMPTY ? v : undefined);
  return {
    game,
    from: slot(parts[1]),
    to: slot(parts[2]),
    r: Math.max(0, Math.min(3, Number(one(sp.r)) || 0)),
  };
}

type T = Awaited<ReturnType<typeof getI18n>>["t"];
function routeTitle(t: T, game: string, a?: string, b?: string) {
  if (a && b) return t("Como evoluir {a} até {b} em {game}", { a, b, game });
  if (b) return t("Como chegar em {name} em {game}", { name: b, game });
  if (a) return t("Rotas de evolução de {name} em {game}", { name: a, game });
  return t("Rota de evolução em {game}", { game });
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  await localeFromParams(props.params);
  const i18n = await getI18n();
  const { t, ln, dn, locale } = i18n;
  const { game, from, to } = await readRoute(props);
  if (!(await props.params).p?.length) return { title: t("Rota de evolução"), description: t("Escolha dois Digimon e veja o caminho mais curto entre eles nos jogos Digimon Story.") };
  const [media, found] = await Promise.all([
    db.media.findUnique({ where: { slug: game.media }, select: { name: true, nameJp: true } }),
    db.digimon.findMany({ where: { slug: { in: [from, to].filter((s): s is string => !!s) } }, select: { slug: true, name: true, nameJp: true } }),
  ]);
  const long = media ? ln(media) : game.name;
  const short = locale === "ja" ? long : game.short;
  const [a, b] = [from, to].map((s) => found.find((d) => d.slug === s));
  const title = routeTitle(t, short, a && (await titleName(i18n, a)), b && (await titleName(i18n, b)));
  if (!a && b) return {
    title,
    description: t("Veja de quais Digimon partir e o caminho mais curto até {name} em {game}.", { name: dn(b), game: long }),
  };
  if (a && !b) {
    const into = await db.evolution.findMany({
      where: { from: { slug: a.slug }, contexts: { some: { media: { slug: game.media } } } },
      select: { to: { select: { name: true, nameJp: true } }, contexts: { where: { media: { slug: game.media } }, select: { requirements: true } } },
      orderBy: { to: { number: "asc" } },
    });
    const names = [...new Set(into.map((e) => dn(e.to)))].slice(0, 4).join(locale === "ja" ? "、" : ", ");
    return {
      title,
      description: names
        ? t(into.some((e) => e.contexts.some((c) => c.requirements)) ? "{name} evolui para {list} em {game}. Veja os requisitos e o caminho mais curto até as formas finais." : "{name} evolui para {list} em {game}. Veja o caminho mais curto até as formas finais.", { name: dn(a), list: names, game: long })
        : t("Escolha aonde quer chegar com {name} e veja o caminho mais curto em {game}.", { name: dn(a), game: long }),
    };
  }
  if (!a || !b) return {
    title,
    description: t("Escolha dois Digimon e veja o caminho mais curto entre eles em {game}.", { game: long }),
  };
  const description = t("Rota de evolução de {a} até {b} em {game}, passo a passo.", { a: dn(a), b: dn(b), game: long });
  const image = { url: `/og/rota/${locale}/${gameCode(game.key)}/${a.slug}/${b.slug}.png`, width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "Digimon Database", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

const STEP = 380;
type Q = { game: string; from?: string; to?: string; r?: number };
const EMPTY = "-";
const routeHref = ({ game, from, to, r }: Q) =>
  `/rota/${gameCode(game)}${from || to ? `/${from ?? EMPTY}` : ""}${to ? `/${to}` : ""}${r ? `?r=${r}` : ""}`;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 80) || undefined;

export default async function RoutePage(props: Props) {
  await localeFromParams(props.params);
  const { t, ln, dn, td, locale } = await getI18n();
  const { game, from: fromSlug, to: toSlug, r: pick } = await readRoute(props);

  const [media, edges, ends, stages] = await Promise.all([
    db.media.findUnique({ where: { slug: game.media }, select: { name: true, nameJp: true } }),
    loadRouteEdges(game.media),
    db.digimon.findMany({
      where: { slug: { in: [fromSlug, toSlug, ...(fromSlug && toSlug ? [] : ROUTE_PRESETS.flat())].filter((s): s is string => !!s) } },
      select: { id: true, number: true, slug: true, name: true, nameJp: true, imageUrl: true, stage: { select: { name: true, slug: true, color: true } } },
    }),
    db.stage.findMany({ select: { name: true, nameEn: true, nameJp: true, order: true, isSpecial: true }, orderBy: [{ order: "asc" }, { isSpecial: "asc" }] }),
  ]);

  const hasReqs = edges.some((e) => e.req);
  const reqTitles = [...new Set(edges.map((e) => e.src).filter((s): s is string => !!s))];
  const reqSources = reqTitles.length ? await db.source.findMany({ where: { title: { in: reqTitles } }, select: { title: true, url: true } }) : [];
  const basisOf = (title: string) => [...new Set(edges.flatMap((e) => (e.src === title && e.basis ? e.basis.split(" · ") : [])))].map((b) => td(b)).join(", ");
  const inGame = new Set(edges.flatMap((e) => [e.from, e.to]));
  const bySlug = (s?: string) => ends.find((d) => d.slug === s);
  const from = bySlug(fromSlug);
  const to = bySlug(toSlug);
  if ((fromSlug && !from) || (toSlug && !to)) notFound();
  const heading = (await props.params).p?.length ? routeTitle(t, locale === "ja" && media ? ln(media) : game.short, from && dn(from), to && dn(to)) : t("Rota de evolução");
  const routes = from && to ? findRoutes(edges, from.id, to.id) : [];
  const route = routes[Math.min(pick, routes.length - 1)] ?? null;

  const presets = from && to ? [] : ROUTE_PRESETS.map(([a, b]) => {
    const x = bySlug(a);
    const y = bySlug(b);
    const r = x && y ? findRoutes(edges, x.id, y.id, 1)[0] : null;
    return x && y && r ? { x, y, steps: r.length } : null;
  }).filter((p): p is NonNullable<typeof p> => !!p).slice(0, 6);

  const near = to && !from ? findStarts(edges, to.id) : from && !to ? findReach(edges, from.id) : new Map<number, number>();
  const direct = to && !from ? edges.filter((e) => e.to === to.id) : from && !to ? edges.filter((e) => e.from === from.id) : [];
  const nearMons = near.size
    ? await db.digimon.findMany({ where: { id: { in: [...near.keys(), ...direct.flatMap((e) => e.partners)] } }, select: { id: true, slug: true, name: true, nameJp: true, imageUrl: true, stage: { select: { name: true, slug: true, color: true, order: true } } } })
    : [];
  const reach = nearMons.filter((m) => near.has(m.id));
  const rookieOrder = reach.some((m) => m.stage?.order === 30) ? 30 : Math.min(...reach.map((m) => m.stage?.order ?? 99));
  const starts = reach
    .filter((m) => (m.stage?.order ?? 99) === rookieOrder)
    .sort((a, b) => near.get(a.id)! - near.get(b.id)! || a.name.localeCompare(b.name))
    .slice(0, 8);
  const top = Math.max(...reach.map((m) => m.stage?.order ?? 0));
  const goals = reach
    .filter((m) => (m.stage?.order ?? 0) === top)
    .sort((a, b) => near.get(a.id)! - near.get(b.id)! || a.name.localeCompare(b.name))
    .slice(0, 12);

  const ids = [...new Set(routes.flatMap((r) => r.flatMap((s) => [s.from, s.to, ...s.partners])))];
  const mons = ids.length
    ? await db.digimon.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true, name: true, nameJp: true, imageUrl: true, stage: { select: { name: true, color: true, order: true } } } })
    : [];
  const mon = (id: number) => mons.find((m) => m.id === id)!;

  const nodes = route ? [route[0].from, ...route.map((s) => s.to)].map(mon) : [];
  const levelOf = nodes.reduce<number[]>((acc, n, i) => [...acc, n.stage?.order ?? acc[i - 1] ?? 30], []);
  const levels = [...new Set(levelOf)].sort((a, b) => b - a);
  const levelName = (order: number) => {
    const s = stages.find((x) => x.order === order && !x.isSpecial) ?? stages.find((x) => x.order === order);
    return s ? ln(s) : "";
  };
  const ups = route?.filter((s) => s.dir === "up").length ?? 0;
  const downs = route ? route.length - ups : 0;
  const teamGame = TEAM_GAMES.find((g) => g.key === game.key);

  const stepCards = (list: typeof reach, href: (m: (typeof reach)[number]) => string) => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {list.map((m, i) => (
        <Link key={m.id} href={href(m)} className="card rise-in group flex items-center gap-3 p-3 transition-colors hover:border-primary/70" style={{ animationDelay: `${i * 50}ms` }}>
          <DigimonAvatar name={dn(m)} imageUrl={m.imageUrl} className="h-12 w-12 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold group-hover:text-primary">{dn(m)}</span>
            <span className="mt-0.5 block font-mono text-[10.5px] uppercase tracking-wider text-muted">{near.get(m.id) === 1 ? t("1 passo") : t("{n} passos", { n: near.get(m.id)! })}</span>
          </span>
          <ArrowRight size={15} aria-hidden="true" className="shrink-0 text-muted transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none" />
        </Link>
      ))}
    </div>
  );

  const credits = reqSources.length > 0 && (
    <p className="mt-2 text-xs text-muted">
      {t("Requisitos:")}{" "}
      {reqSources.map((s, i) => (
        <span key={s.title}>
          {i > 0 && ", "}
          {s.url?.startsWith("/") ? <Link href={s.url} className="underline-offset-2 hover:text-fg hover:underline">{s.title}</Link> : s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-fg hover:underline">{s.title}</a> : s.title}
          {basisOf(s.title) && ` (${t("compilado de {fontes}", { fontes: basisOf(s.title) })})`}
          {s.title === "Wikimon" && (
            <>
              {" ("}
              <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-fg hover:underline">CC BY-SA 3.0</a>
              {")"}
            </>
          )}
        </span>
      ))}
      .
    </p>
  );

  const slot = (side: "from" | "to") => {
    const d = side === "from" ? from : to;
    const path = ["rota", gameCode(game.key), ...(side === "from" ? ["*", ...(toSlug ? [toSlug] : [])] : [fromSlug ?? EMPTY, "*"])];
    return (
      <div className="card relative flex min-h-24 flex-col justify-center p-3">
        <span className="label mb-2">{side === "from" ? t("Sai de") : t("Chega em")}</span>
        {d ? (
          <div className="flex items-center gap-3">
            <DigimonAvatar name={dn(d)} imageUrl={d.imageUrl} sizes="56px" className="h-14 w-14 shrink-0" />
            <div className="min-w-0">
              <Link href={`/digimon/${d.slug}`} className="block truncate font-display text-lg font-bold tracking-tight hover:text-primary">{dn(d)}</Link>
              <span className="mt-1 flex"><StageBadge stage={d.stage} link={false} /></span>
            </div>
            <Link
              href={routeHref({ game: game.key, from: side === "from" ? undefined : fromSlug, to: side === "to" ? undefined : toSlug })}
              scroll={false}
              aria-label={t("Trocar {name}", { name: dn(d) })}
              title={t("Trocar {name}", { name: dn(d) })}
              className="ml-auto self-start rounded-md p-1 text-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <X size={15} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <DigimonPickerNav path={path} placeholder={t("Buscar Digimon...")} />
        )}
      </div>
    );
  };

  const kindPill = (s: RouteStep) => {
    const k = EVOLUTION_KINDS[s.kind as EvolutionKind];
    return k && s.kind !== "normal" ? <Pill color={k.color}>{t(k.short)}</Pill> : null;
  };

  const missing = from && to && !routes.length ? [from, to].filter((d) => !inGame.has(d.id)) : [];

  return (
    <div>
      <section className="border-b border-line">
        <Container className="py-8 md:py-10">
          <Breadcrumbs items={[[null, t("Rota de evolução")]]} />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-balance text-3xl font-bold tracking-tight [word-break:auto-phrase] sm:text-4xl">{heading}</h1>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{t("Diga qual Digimon você tem e qual quer ter. A rota mostra o caminho mais curto, contando digivoluções e regressões.")}</p>
            </div>
            <nav aria-label={t("Jogo")} className="inline-flex max-w-full flex-wrap rounded-[7px] border border-line bg-bg p-0.5">
              {ROUTE_GAMES.map((g) => (
                <Link
                  key={g.key}
                  href={routeHref({ game: g.key, from: fromSlug, to: toSlug })}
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

          <div className="mt-8 grid items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            {slot("from")}
            <Link
              href={routeHref({ game: game.key, from: toSlug, to: fromSlug })}
              scroll={false}
              aria-label={t("Inverter")}
              title={t("Inverter")}
              className="group mx-auto flex h-9 w-9 self-center items-center justify-center rounded-full border border-line bg-bg text-muted transition-colors hover:border-primary/60 hover:text-primary"
            >
              <ArrowLeftRight size={16} aria-hidden="true" className="rotate-90 transition-transform duration-300 md:rotate-0 md:group-hover:rotate-180 motion-reduce:transition-none" />
            </Link>
            {slot("to")}
          </div>

          {route && (
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <span><span className="text-muted">{t("Passos")}</span> <strong className="font-semibold">{route.length}</strong></span>
              <span><span className="text-muted">{t("Digivoluções")}</span> <strong className="font-semibold">{ups}</strong></span>
              <span><span className="text-muted">{t("Regressões")}</span> <strong className="font-semibold">{downs}</strong></span>
              <span className="flex flex-wrap gap-2 sm:ml-auto">
                {teamGame && to && (
                  <Link href={`/time/${gameCode(teamGame.key)}/${encodeTeam([to.number])}`} className="btn btn-ghost h-8 px-3 text-[13px]">
                    <PX.team size={14} aria-hidden="true" />
                    {t("Pôr no time")}
                  </Link>
                )}
                <CopyLink label={t("Copiar link")} />
                <Link href={routeHref({ game: game.key })} className="btn btn-ghost h-8 px-3 text-[13px]">
                  <RotateCcw size={14} aria-hidden="true" />
                  {t("Limpar")}
                </Link>
              </span>
            </div>
          )}
        </Container>
      </section>

      <Container className="space-y-14 py-10">
        {to && !from ? (
          !inGame.has(to.id) ? (
            <EmptyState>{t("{names} não aparece em {game}.", { names: dn(to), game: game.short })}</EmptyState>
          ) : !starts.length ? (
            <EmptyState>{t("Nenhum Digimon digivolve para {name} em {game}. Ele já é um começo de linha.", { name: dn(to), game: game.short })}</EmptyState>
          ) : (
            <>
              <Section title={t("Evolui de")} description={t("Quem evolui direto para {name} em {game} e o que o jogo pede.", { name: dn(to), game: game.short })}>
                <EvolutionSources edges={direct} mons={nearMons} />
                {credits && <div className="mt-4">{credits}</div>}
              </Section>
              <Section title={t("Por onde começar")} description={t("Quem chega em {name} com menos passos em {game}. Escolha um para ver a rota.", { name: dn(to), game: game.short })}>
                {stepCards(starts, (m) => routeHref({ game: game.key, from: m.slug, to: to.slug }))}
              </Section>
            </>
          )
        ) : from && !to && direct.length ? (
          <>
            <Section title={t("Evolui para")} description={t("Para quem {name} evolui direto em {game} e o que o jogo pede.", { name: dn(from), game: game.short })}>
              <EvolutionSources into edges={direct} mons={nearMons} />
              {credits && <div className="mt-4">{credits}</div>}
            </Section>
            <Section title={t("Até onde dá pra chegar")} description={t("As formas mais altas que {name} alcança em {game}. Escolha uma para ver a rota.", { name: dn(from), game: game.short })}>
              {stepCards(goals, (m) => routeHref({ game: game.key, from: from.slug, to: m.slug }))}
            </Section>
          </>
        ) : !from || !to ? (
          <>
            {from && (
              <div className="space-y-4">
                <EmptyState>{t(inGame.has(from.id) ? "{names} não evolui para mais nenhum Digimon em {game}." : "{names} não aparece em {game}.", { names: dn(from), game: game.short })}</EmptyState>
                {inGame.has(from.id) && (
                  <div className="text-center">
                    <Link href={routeHref({ game: game.key, to: from.slug })} className="btn btn-ghost">{t("Como chegar em {name} em {game}", { name: dn(from), game: game.short })}</Link>
                  </div>
                )}
              </div>
            )}
            <Section title={t("Rotas populares")} description={t("Comece por uma destas ou escolha os dois Digimon acima.")}>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {presets.map(({ x, y, steps }, i) => (
                  <Link key={`${x.slug}-${y.slug}`} href={routeHref({ game: game.key, from: x.slug, to: y.slug })} className="card rise-in group flex flex-col gap-2.5 p-3 transition-colors hover:border-primary/70" style={{ animationDelay: `${i * 60}ms` }}>
                    <span className="flex items-center gap-3">
                      <DigimonAvatar name={dn(x)} imageUrl={x.imageUrl} className="h-12 w-12 shrink-0 transition-transform duration-300 group-hover:translate-x-1.5 motion-reduce:transition-none" />
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="h-px flex-1 border-t border-dashed border-line transition-colors group-hover:border-primary/70" aria-hidden="true" />
                        <span className="shrink-0 font-mono text-[10.5px] uppercase tracking-wider text-muted">{t("{n} passos", { n: steps })}</span>
                        <span className="h-px flex-1 border-t border-dashed border-line transition-colors group-hover:border-primary/70" aria-hidden="true" />
                      </span>
                      <DigimonAvatar name={dn(y)} imageUrl={y.imageUrl} className="h-12 w-12 shrink-0 transition-transform duration-300 group-hover:-translate-x-1.5 motion-reduce:transition-none" />
                    </span>
                    <span className="flex items-baseline justify-between gap-3 text-sm font-semibold">
                      <span className="truncate group-hover:text-primary">{dn(x)}</span>
                      <span className="truncate text-right group-hover:text-primary">{y.name}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </Section>
          </>
        ) : from.id === to.id ? (
          <EmptyState>{t("Escolha dois Digimon diferentes.")}</EmptyState>
        ) : !route ? (
          <EmptyState>
            {missing.length
              ? t("{names} não aparece em {game}.", { names: missing.map((d) => dn(d)).join(", "), game: game.short })
              : t("Não existe rota entre {a} e {b} em {game}.", { a: dn(from), b: dn(to), game: game.short })}
          </EmptyState>
        ) : (
          <>
            <Section title={t("O caminho")} description={t("Cada degrau é um estágio. Subir é digivolver, descer é regredir.")}>
              <div className="card scroll-slim overflow-x-auto p-4 md:p-6">
                <div
                  className="relative grid"
                  style={{ gridTemplateColumns: `minmax(4.5rem, 6.5rem) repeat(${nodes.length}, minmax(6.25rem, 1fr))`, gridTemplateRows: `repeat(${levels.length}, 6.5rem)` }}
                >
                  {levels.map((lv, r) => (
                    <div key={lv} className="contents">
                      <span className="label flex items-center pr-3" style={{ gridColumn: 1, gridRow: r + 1 }}>{levelName(lv)}</span>
                      <span aria-hidden="true" className="flex items-center" style={{ gridColumn: "2 / -1", gridRow: r + 1 }}>
                        <span className="block w-full border-t border-dashed border-line" />
                      </span>
                    </div>
                  ))}
                  <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${nodes.length} ${levels.length}`}
                    preserveAspectRatio="none"
                    className="pointer-events-none h-full w-full"
                    style={{ gridColumn: "2 / -1", gridRow: "1 / -1" }}
                  >
                    {route.map((s, i) => (
                      <line
                        key={`${s.from}-${s.to}-${i}`}
                        x1={i + 0.5} y1={levels.indexOf(levelOf[i]) + 0.5}
                        x2={i + 1.5} y2={levels.indexOf(levelOf[i + 1]) + 0.5}
                        pathLength={s.dir === "down" ? undefined : 1}
                        vectorEffect="non-scaling-stroke"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeDasharray={s.dir === "down" ? "5 6" : undefined}
                        className={s.dir === "down" ? "fade-in stroke-muted" : "draw stroke-primary"}
                        style={{ animationDelay: `${i * STEP + 120}ms`, animationDuration: "280ms" }}
                      />
                    ))}
                  </svg>
                  {nodes.map((n, i) => {
                    const edge = i === 0 || i === nodes.length - 1;
                    return (
                      <Link
                        key={`${n.id}-${i}`}
                        href={`/digimon/${n.slug}`}
                        className="pop-in group relative z-10 flex flex-col items-center justify-center px-1 text-center"
                        style={{ gridColumn: i + 2, gridRow: levels.indexOf(levelOf[i]) + 1, animationDelay: `${i * STEP}ms` }}
                      >
                        <span
                          className={cn("rounded-[4px] transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none", i === nodes.length - 1 && "glow-pulse")}
                          style={i === nodes.length - 1 ? ({ "--glow": "color-mix(in oklab, var(--primary) 55%, transparent)", animationDelay: `${nodes.length * STEP}ms` } as React.CSSProperties) : undefined}
                        >
                          <DigimonAvatar
                            name={dn(n)}
                            imageUrl={n.imageUrl}
                            sizes="64px"
                            className={cn("h-16 w-16 ring-4 ring-surface", edge && "outline-2 outline-offset-4 outline-primary")}
                          />
                        </span>
                        <span className={cn("mt-2 w-full truncate text-xs group-hover:text-primary", edge ? "font-bold" : "font-medium")}>{dn(n)}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </Section>

            <div className="grid gap-14 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <Section title={t("Passo a passo")}>
                <ol className="space-y-2">
                  {route.map((s, i) => {
                    const a = mon(s.from);
                    const b = mon(s.to);
                    return (
                      <li key={`${s.from}-${s.to}-${i}`} className="rise-in flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[8px] border border-line bg-surface px-3 py-2.5" style={{ animationDelay: `${i * 70}ms` }}>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-2 font-mono text-xs tabular-nums text-muted">{i + 1}</span>
                        <span className={cn("shrink-0 text-xs font-semibold sm:w-24", s.dir === "up" ? "text-primary" : "text-muted")}>
                          {s.dir === "up" ? t("Digivolve") : t("Regride")}
                        </span>
                        <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                          <Link href={`/digimon/${a.slug}`} className="truncate hover:text-primary">{dn(a)}</Link>
                          <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-muted" />
                          <Link href={`/digimon/${b.slug}`} className="truncate font-semibold hover:text-primary">{dn(b)}</Link>
                        </span>
                        {kindPill(s)}
                        {s.partners.length > 0 && (
                          <span className="flex items-center gap-1.5 text-xs text-muted">
                            {t("com")}
                            {s.partners.map(mon).map((p) => (
                              <Link key={p.id} href={`/digimon/${p.slug}`} className="flex items-center gap-1.5 font-medium text-fg hover:text-primary">
                                <DigimonAvatar name={dn(p)} imageUrl={p.imageUrl} sizes="24px" className="h-6 w-6" />
                                {dn(p)}
                              </Link>
                            ))}
                          </span>
                        )}
                        {s.dir === "down" ? (
                          <span className="basis-full pl-9 text-xs text-muted">{t("Regredir não tem requisito.")}</span>
                        ) : s.req && (
                          s.req.split(" / ").map((alt) => (
                            <span key={alt} className="flex basis-full flex-wrap gap-1.5 pl-9">
                              {alt.split(" · ").filter((r) => !(s.partners.length && r.includes(" + "))).map((r) => (
                                <span key={r} className="rounded-[5px] bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] tabular-nums">{r}</span>
                              ))}
                            </span>
                          ))
                        )}
                      </li>
                    );
                  })}
                </ol>
                {route.some((s) => s.dir === "up" && !s.req) && (
                  <p className="mt-4 text-xs text-muted">
                    {hasReqs ? t("Alguns requisitos ainda não estão no site.") : t("Os requisitos de {game} ainda não estão no site.", { game: game.short })}
                  </p>
                )}
                {credits}
              </Section>

              {routes.length > 1 && (
                <Section title={t("Rotas com {n} passos", { n: route.length })} description={t("Escolha uma para ver no gráfico.")}>
                  <ul className="space-y-2">
                    {routes.map((r, i) => {
                      const current = r === route;
                      const chain = [r[0].from, ...r.map((s) => s.to)].map(mon);
                      return (
                        <li key={i} className="rise-in" style={{ animationDelay: `${i * 70}ms` }}>
                          <Link
                            href={routeHref({ game: game.key, from: fromSlug, to: toSlug, r: i })}
                            scroll={false}
                            aria-current={current ? "true" : undefined}
                            className={cn("flex items-center gap-1 overflow-hidden rounded-[8px] border p-2 transition-colors", current ? "border-primary/70 bg-primary/10" : "border-line bg-surface hover:border-primary/50")}
                          >
                            {chain.map((m, j) => (
                              <span key={`${m.id}-${j}`} className="flex shrink-0 items-center gap-1">
                                {j > 0 && <ChevronRight size={12} aria-hidden="true" className={r[j - 1].dir === "up" ? "text-primary" : "text-muted"} />}
                                <DigimonAvatar name={dn(m)} imageUrl={m.imageUrl} sizes="32px" className="h-8 w-8" />
                              </span>
                            ))}
                            <span className="sr-only">{chain.map((m) => dn(m)).join(" → ")}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </Section>
              )}
            </div>
          </>
        )}
      </Container>
    </div>
  );
}
