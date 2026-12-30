import Link from "@/components/link";
import type { Metadata } from "next";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Check, ChevronDown } from "lucide-react";
import { PX } from "@/components/pixel-icons";
import { db } from "@/lib/db";
import { cardSelect } from "@/lib/queries";
import { Container, Missing, PageHeader } from "@/components/ui";
import { DigimonAvatar } from "@/components/digimon-avatar";
import { EvoKindBadge, StatusBadge } from "@/components/badges";
import { DigimonPickerNav } from "@/components/digimon-picker-nav";
import { WorksBar, type WorkChoice } from "@/components/works-bar";
import { WORK_ICONS } from "@/components/work-icons";
import { MEDIA_KINDS, mediaKindOf } from "@/lib/constants";
import { cn, param, paramList } from "@/lib/utils";
import { getI18n, localeFromParams } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t("Comparar entre jogos e mídias") };
}

const DEFAULT_COLUMNS = 4;
const EXAMPLES = ["agumon", "gabumon", "guilmon", "gaioumon"];

type SP = Promise<Record<string, string | string[] | undefined>>;
type Cell = { requirements: string | null; notes: string | null; status: string };
type Target = { slug: string; name: string; nameJp: string | null; imageUrl: string | null; stage: { color: string } | null; attribute: { color: string } | null };
type Row = { key: string; target: Target; label: string; requirements: string | null; kind: string; status: string; cells: Map<number, Cell> };
type Column = { id: number; slug: string; name: string; kind: string; year: number | null; color: string; count: number; empty: boolean };

export default async function CompareUniverses({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: SP }) {
  await localeFromParams(params);
  const sp = await searchParams;
  const { t, td, ln, dn } = await getI18n();
  const slug = param(sp.digimon);
  const wanted = paramList(sp.m);
  const allMedia = await db.media.findMany({ orderBy: [{ year: "asc" }], include: { features: { where: { category: "evolution-system" }, take: 1 }, stages: { include: { stage: true } } } });

  const d = slug
    ? await db.digimon.findUnique({
        where: { slug },
        include: {
          stage: true,
          attribute: true,
          appearances: { include: { media: true } },
          evolutionsFrom: { include: { to: { select: cardSelect }, partners: { include: { digimon: { select: { name: true, nameJp: true } } } }, contexts: { include: { media: true } } } },
          evolutionsTo: { include: { from: { select: cardSelect }, partners: { include: { digimon: { select: { name: true, nameJp: true } } } }, contexts: { include: { media: true } } } },
          partnerIn: { include: { evolution: { include: { to: { select: cardSelect }, from: { select: { name: true, nameJp: true } }, contexts: { include: { media: true } } } } } },
        },
      })
    : null;
  const examples = d ? [] : await db.digimon.findMany({ where: { slug: { in: EXAMPLES } }, select: { ...cardSelect } });

  const counts = new Map<number, number>();
  const appears = new Set<number>();
  if (d) {
    d.appearances.forEach((a) => appears.add(a.mediaId));
    [...d.evolutionsFrom, ...d.evolutionsTo, ...d.partnerIn.map((p) => p.evolution)].forEach((e) => e.contexts.forEach((c) => counts.set(c.mediaId, (counts.get(c.mediaId) ?? 0) + 1)));
  }
  const count = (id: number) => counts.get(id) ?? 0;

  const ranked = [...allMedia].filter((m) => count(m.id) > 0).sort((a, b) => Number(a.imported) - Number(b.imported) || count(b.id) - count(a.id));
  const selected = wanted.length
    ? wanted.map((w) => allMedia.find((m) => m.slug === w)).filter((m): m is (typeof allMedia)[number] => !!m)
    : d
      ? ranked.slice(0, DEFAULT_COLUMNS)
      : [];

  const choices: WorkChoice[] = allMedia.map((m) => ({ slug: m.slug, name: ln(m), kind: m.kind, year: m.year, color: m.color, count: count(m.id), appears: appears.has(m.id), main: !m.imported }));
  const columns: Column[] = selected.map((m) => ({ id: m.id, slug: m.slug, name: ln(m), kind: m.kind, year: m.year, color: m.color, count: count(m.id), empty: count(m.id) === 0 && !appears.has(m.id) }));

  const toRows = (list: { id: number; kind: string; status: string; label: string; requirements: string | null; target: Target; contexts: { mediaId: number; requirements: string | null; notes: string | null; status: string }[] }[]) =>
    list.map<Row>((e) => ({
      key: `${e.id}`,
      target: e.target,
      label: e.label,
      requirements: td(e.requirements),
      kind: e.kind,
      status: e.status,
      cells: new Map(e.contexts.map((c) => [c.mediaId, { requirements: td(c.requirements), notes: td(c.notes), status: c.status }])),
    }));

  const nextRows = d
    ? toRows([
        ...d.evolutionsFrom.map((e) => ({ ...e, target: e.to, label: e.partners.length ? t("com {names}", { names: e.partners.map((p) => dn(p.digimon)).join(", ") }) : "" })),
        ...d.partnerIn.map(({ evolution: e }) => ({ ...e, target: e.to, label: t("com {names}", { names: dn(e.from) }) })),
      ])
    : [];
  const prevRows = d ? toRows(d.evolutionsTo.map((e) => ({ ...e, target: e.from, label: e.partners.length ? `+ ${e.partners.map((p) => dn(p.digimon)).join(", ")}` : "" }))) : [];
  const totalWorks = new Set([...counts.keys(), ...appears]).size;

  return (
    <div>
      <PageHeader
        crumbs={[["/universos", t("Universos")], [null, t("Comparar entre obras")]]}
        eyebrow={t("Digimon por Universo")}
        title={t("Como um Digimon muda entre jogos e mídias")}
        subtitle={t("Escolha um Digimon e as obras para comparar. Cada jogo tem seu próprio sistema — células vazias significam que a evolução não está registrada naquela obra, não que ela seja impossível.")}
      >
        <div className="max-w-md">
          <DigimonPickerNav basePath="/universos/comparar" param="digimon" keep={{ m: wanted.join(",") }} placeholder={d ? t("Trocar Digimon (atual: {name})", { name: dn(d) }) : t("Escolha um Digimon...")} />
        </div>
      </PageHeader>

      <Container className="space-y-6 py-8">
        {!d ? (
          <div className="card overflow-hidden">
            <div className="flex flex-col items-center gap-3 px-6 pb-6 pt-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><PX.games size={22} /></span>
              <h2 className="font-display text-xl font-semibold">{t("Escolha um Digimon para começar")}</h2>
              <p className="max-w-lg text-sm text-muted">{t("Use a busca acima ou comece por um destes. As obras com mais dados dele entram na comparação automaticamente.")}</p>
            </div>
            <div className="grid gap-3 border-t border-line bg-surface-2/30 p-4 sm:grid-cols-2 lg:grid-cols-4">
              {EXAMPLES.map((s) => examples.find((e) => e.slug === s)).filter((e): e is (typeof examples)[number] => !!e).map((e, i) => (
                <Link
                  key={e.slug}
                  href={`/universos/comparar?digimon=${e.slug}`}
                  className="rise-in group flex items-center gap-3 rounded-lg border border-line bg-surface p-3 transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:shadow-lg"
                  style={{ "--c": e.stage?.color ?? "var(--primary)", animationDelay: `${i * 60}ms` } as React.CSSProperties}
                >
                  <DigimonAvatar name={dn(e)} imageUrl={e.imageUrl} color={e.stage?.color} accent={e.attribute?.color} className="h-12 w-12 shrink-0 transition-transform group-hover:scale-110" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold group-hover:text-primary">{dn(e)}</span>
                    <span className="block text-xs text-muted">{e.stage && ln(e.stage)}</span>
                  </span>
                  <ArrowRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="card flex flex-wrap items-center gap-4 p-4 sm:p-5" style={{ "--c": d.stage?.color ?? "var(--primary)" } as React.CSSProperties}>
              <DigimonAvatar name={dn(d)} imageUrl={d.imageUrl} color={d.stage?.color} accent={d.attribute?.color} className="h-16 w-16 shrink-0" priority />
              <div className="min-w-0 flex-1">
                <Link href={`/digimon/${d.slug}`} className="font-display text-2xl font-semibold tracking-tight hover:text-primary">{dn(d)}</Link>
                <div className="mt-0.5 text-sm text-muted">{[d.stage && ln(d.stage), d.attribute && t(d.attribute.name).split(" (")[0]].filter(Boolean).join(" · ")}</div>
              </div>
              {totalWorks > 0 && (
                <div className="flex flex-wrap gap-2">
                  <Stat value={totalWorks} label={t("obras com dados")} />
                  <Stat value={[...prevRows, ...nextRows].filter((r) => r.cells.size > 0).length} label={t("evoluções com obra")} />
                </div>
              )}
              <Link href={`/linhas/${d.slug}`} className="btn btn-ghost h-10 shrink-0"><PX.lines size={15} />{t("Ver árvore")}</Link>
            </div>

            {totalWorks === 0 ? (
              <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-2 text-muted"><PX.games size={22} /></span>
                <h2 className="font-display text-xl font-semibold">{t("Ainda não há dados de {name} por obra", { name: dn(d) })}</h2>
                <p className="max-w-lg text-sm text-muted">{t("Nenhuma evolução ou aparição dele está registrada em jogos, animes ou outras obras. Veja a página dele ou escolha outro Digimon na busca acima.")}</p>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  <Link href={`/digimon/${d.slug}`} className="btn btn-primary">{t("Abrir página de {name}", { name: dn(d) })}</Link>
                  <Link href="/universos/comparar" className="btn btn-ghost">{t("Escolher outro Digimon")}</Link>
                </div>
              </div>
            ) : (
              <WorksBar choices={choices} selected={columns.map((c) => c.slug)} digimon={d.slug} />
            )}

            {totalWorks === 0 ? null : !columns.length ? (
              <div className="card p-10 text-center text-sm text-muted">{t("Adicione pelo menos uma obra para montar a comparação.")}</div>
            ) : (
              <div className="card scroll-slim overflow-x-auto">
                <table className="w-full table-fixed border-separate border-spacing-0 text-sm" style={{ minWidth: 300 + columns.length * 200 }}>
                  <colgroup>
                    <col className="w-[300px]" />
                    {columns.map((m) => <col key={m.id} />)}
                  </colgroup>
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-20 border-b border-line bg-surface p-4 text-left align-bottom">
                        <span className="label">{t("Obra")}</span>
                      </th>
                      {columns.map((m) => {
                        const Icon = WORK_ICONS[mediaKindOf(m.kind)];
                        return (
                          <th key={m.id} className={cn("relative border-b border-l border-line p-4 text-left align-bottom font-normal", m.empty && "opacity-60")} style={{ "--c": m.color } as React.CSSProperties}>
                            <span className="absolute inset-x-0 top-0 h-1" style={{ background: "var(--c)" }} />
                            <span className="mb-2 flex items-center justify-between gap-2">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "color-mix(in oklab, var(--c) 16%, transparent)", color: "color-mix(in oklab, var(--c) 75%, var(--fg))" }}>
                                <Icon size={16} />
                              </span>
                              {m.empty ? (
                                <span className="rounded-full border border-line px-2 py-0.5 text-[10.5px] text-muted">{t("sem dados")}</span>
                              ) : m.count > 0 && (
                                <span className="rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold" style={{ background: "color-mix(in oklab, var(--c) 16%, transparent)", color: "color-mix(in oklab, var(--c) 70%, var(--fg))" }}>{m.count === 1 ? t("1 evolução") : t("{n} evoluções", { n: m.count })}</span>
                              )}
                            </span>
                            <Link href={`/universos/${m.slug}`} className="block font-semibold leading-tight hover:text-primary">{m.name}</Link>
                            <div className="mt-0.5 text-xs text-muted">{t(MEDIA_KINDS[mediaKindOf(m.kind)].label)}{m.year ? ` · ${m.year}` : ""}</div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    <GroupRow icon={<PX.about size={13} />} title={t("Visão geral")} span={columns.length} />
                    <tr>
                      <RowHead>{t("Aparece na obra")}</RowHead>
                      {columns.map((m) => {
                        const a = d.appearances.find((x) => x.mediaId === m.id);
                        return (
                          <Td key={m.id}>
                            {a ? (
                              <span className="inline-flex items-start gap-1.5"><Check size={14} className="mt-0.5 shrink-0" style={{ color: m.color }} />{td(a.role) ?? t("Sim")}{a.form ? ` · ${td(a.form)}` : ""}</span>
                            ) : <Empty label={t("Não registrado")} />}
                          </Td>
                        );
                      })}
                    </tr>
                    <tr>
                      <RowHead>{t("Sistema de evolução")}</RowHead>
                      {selected.map((m) => (
                        <Td key={m.id} className="text-xs text-muted">
                          {m.features[0] ? (
                            <details className="group/sys">
                              <summary className="cursor-pointer list-none">
                                <b className="text-fg">{td(m.features[0].title)}</b>
                                <span className="mt-1 line-clamp-3 group-open/sys:line-clamp-none">{td(m.features[0].body)}</span>
                              </summary>
                            </details>
                          ) : <Empty label={t("Não cadastrado")} />}
                        </Td>
                      ))}
                    </tr>
                    <tr>
                      <RowHead>{t("Estágios disponíveis")}</RowHead>
                      {selected.map((m) => (
                        <Td key={m.id}>
                          {m.stages.length ? (
                            <div className="flex flex-wrap gap-1">
                              {[...m.stages].sort((a, b) => a.stage.order - b.stage.order).map((s) => (
                                <span key={s.stageId} className="rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium" style={{ background: `color-mix(in oklab, ${s.stage.color} 15%, transparent)`, color: `color-mix(in oklab, ${s.stage.color} 70%, var(--fg))` }}>
                                  {ln(s.stage)}
                                </span>
                              ))}
                            </div>
                          ) : <Empty label={t("Não cadastrado")} />}
                        </Td>
                      ))}
                    </tr>
                    <EvoSection icon={<ArrowDownLeft size={13} />} title={t("Evolui a partir de")} rows={prevRows} columns={columns} />
                    <EvoSection icon={<ArrowUpRight size={13} />} title={t("Pode evoluir para")} rows={nextRows} columns={columns} />
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Container>
    </div>
  );
}

function Empty({ label }: { label: string }) {
  return <span className="inline-block h-1 w-3 rounded-full bg-line" title={label} aria-label={label} />;
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg border border-line px-3 py-1.5 text-center">
      <div className="font-display text-lg font-semibold tabular-nums leading-tight">{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}

function RowHead({ children }: { children: React.ReactNode }) {
  return <th className="sticky left-0 z-10 border-b border-line bg-surface p-4 text-left align-top text-xs font-semibold uppercase tracking-wide text-muted">{children}</th>;
}

function Td({ children, className, style, compact }: { children?: React.ReactNode; className?: string; style?: React.CSSProperties; compact?: boolean }) {
  return <td className={cn("border-b border-l border-line", compact ? "px-3 py-2 align-middle" : "p-4 align-top", className)} style={style}>{children}</td>;
}

function GroupRow({ title, span, icon, count }: { title: string; span: number; icon: React.ReactNode; count?: number }) {
  return (
    <tr>
      <td colSpan={span + 1} className="border-b border-line bg-surface-2/60 px-4 py-2">
        <span className="sticky left-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-accent">
          {icon}
          {title}
          {count != null && <span className="rounded-full bg-accent/15 px-1.5 font-mono text-[10.5px] tracking-normal">{count}</span>}
        </span>
      </td>
    </tr>
  );
}

async function EvoSection({ icon, title, rows, columns }: { icon: React.ReactNode; title: string; rows: Row[]; columns: Column[] }) {
  const { t, dn } = await getI18n();
  const hits = (r: Row) => columns.filter((c) => r.cells.has(c.id)).length;
  const shown = rows.filter((r) => hits(r) > 0).sort((a, b) => hits(b) - hits(a) || a.target.name.localeCompare(b.target.name));
  const hidden = rows.filter((r) => hits(r) === 0).sort((a, b) => a.target.name.localeCompare(b.target.name));
  const span = columns.length + 1;

  return (
    <>
      <GroupRow icon={icon} title={title} span={columns.length} count={shown.length} />
      {!rows.length && (
        <tr><td colSpan={span} className="border-b border-line p-4"><Missing>{t("Nenhuma evolução cadastrada.")}</Missing></td></tr>
      )}
      {rows.length > 0 && !shown.length && (
        <tr><td colSpan={span} className="border-b border-line p-4 text-sm text-muted">{t("Nenhuma dessas evoluções está registrada nas obras escolhidas.")}</td></tr>
      )}
      {shown.map((r) => <EvoRow key={r.key} row={r} columns={columns} />)}
      {hidden.length > 0 && (
        <tr>
          <td colSpan={span} className="border-b border-line p-0">
            <details className="group/more">
              <summary className="sticky left-0 flex w-fit cursor-pointer list-none items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-muted hover:text-fg">
                <ChevronDown size={14} className="transition-transform group-open/more:rotate-180" />
                {t("{n} evoluções sem registro nestas obras", { n: hidden.length })}
              </summary>
              <div className="sticky left-0 flex max-w-[calc(100vw-4rem)] flex-wrap gap-1.5 px-4 pb-4">
                {hidden.map((r) => (
                  <Link key={r.key} href={`/universos/comparar?digimon=${r.target.slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-line py-0.5 pl-0.5 pr-2.5 text-xs hover:border-primary/50 hover:text-primary">
                    <DigimonAvatar name={dn(r.target)} imageUrl={r.target.imageUrl} color={r.target.stage?.color} className="h-5 w-5 rounded-full" sizes="20px" />
                    {dn(r.target)}
                  </Link>
                ))}
              </div>
            </details>
          </td>
        </tr>
      )}
    </>
  );
}

async function EvoRow({ row: r, columns }: { row: Row; columns: Column[] }) {
  const { t, dn } = await getI18n();
  return (
    <tr className="group/row">
      <th className="sticky left-0 z-10 border-b border-line bg-surface px-3 py-2 text-left align-middle font-normal transition-colors group-hover/row:z-30 group-hover/row:bg-surface-2">
        <div className="flex items-center gap-2.5">
          <DigimonAvatar name={dn(r.target)} imageUrl={r.target.imageUrl} color={r.target.stage?.color} accent={r.target.attribute?.color} className="h-8 w-8 shrink-0" />
          <div className="min-w-0 flex-1">
            <Link href={`/universos/comparar?digimon=${r.target.slug}`} className="block truncate font-semibold hover:text-primary" title={t("Comparar {name}", { name: dn(r.target) })}>
              {dn(r.target)}
            </Link>
            {(r.kind !== "normal" || r.label || r.requirements) && (
              <div className="flex min-w-0 items-center gap-1.5">
                {r.kind !== "normal" && <span className="shrink-0"><EvoKindBadge kind={r.kind} /></span>}
                {(r.label || r.requirements) && (
                  <div className="group/tip relative min-w-0" tabIndex={0}>
                    <p className="truncate text-[11.5px] leading-snug text-muted underline decoration-dotted decoration-line underline-offset-2">
                      {r.label}
                      {r.label && r.requirements && " · "}
                      {r.requirements && <><span className="font-semibold text-fg/70">{t("Requisito geral:")}</span> {r.requirements}</>}
                    </p>
                    <span
                      role="tooltip"
                      className="pointer-events-none invisible absolute bottom-full left-0 z-40 mb-2.5 w-72 translate-y-1 rounded-lg border border-line bg-surface p-3 text-left opacity-0 shadow-xl shadow-black/25 transition-[opacity,transform,visibility] duration-150 group-hover/tip:visible group-hover/tip:translate-y-0 group-hover/tip:opacity-100 group-focus/tip:visible group-focus/tip:translate-y-0 group-focus/tip:opacity-100"
                    >
                      <span className="absolute -bottom-[5px] left-5 h-2.5 w-2.5 rotate-45 border-b border-r border-line bg-surface" />
                      {r.label && <span className="mb-1.5 block text-xs font-medium text-fg">{r.label}</span>}
                      {r.requirements && (
                        <>
                          <span className="label mb-1 flex items-center gap-1.5 text-[11px]"><PX.about size={12} />{t("Requisito geral")}</span>
                          <span className="block text-[13px] leading-relaxed text-fg">{r.requirements}</span>
                          <span className="mt-2 block border-t border-line pt-2 text-[11px] leading-snug text-muted">{t("A fonte não diz em qual obra esse requisito vale.")}</span>
                        </>
                      )}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </th>
      {columns.map((m) => {
        const c = r.cells.get(m.id);
        return c ? (
          <Td key={m.id} compact className="relative transition-colors" style={{ background: `color-mix(in oklab, ${m.color} 7%, transparent)` }}>
            <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full" style={{ background: m.color }} />
            <div className="space-y-1">
              <div className="flex items-center gap-1 text-xs font-semibold" style={{ color: `color-mix(in oklab, ${m.color} 70%, var(--fg))` }}>
                <Check size={13} strokeWidth={3} />{t("Registrada")}
              </div>
              {c.requirements && <div className="text-xs leading-relaxed">{c.requirements}</div>}
              {c.notes && <div className="text-xs text-muted">{c.notes}</div>}
              {c.status !== "media" && <StatusBadge status={c.status} />}
            </div>
          </Td>
        ) : (
          <Td key={m.id} compact className="text-center">
            <span className="inline-block h-1 w-1 rounded-full bg-line" aria-label={t("Não registrada nesta obra")} />
          </Td>
        );
      })}
    </tr>
  );
}
