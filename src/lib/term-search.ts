import "server-only";
import { db } from "./db";
import { MEDIA_KINDS, mediaKindOf } from "./constants";
export type TermKind = "universo" | "estagio" | "atributo" | "tipo" | "familia" | "grupo";
export type TermResult = { kind: TermKind; href: string; label: string; sub: string; color: string | null };

type Row = { kind: TermKind; slug: string; name: string; nameJp: string | null; extra?: string | null; color?: string | null; mediaKind?: string };
type Named = { name: string; nameJp?: string | null };
type I18n = { t: (s: string) => string; ln: (e: Named) => string };

const BASE: Record<TermKind, string> = {
  universo: "/universos",
  estagio: "/estagios",
  atributo: "/atributos",
  tipo: "/tipos",
  familia: "/familias",
  grupo: "/grupos",
};
const KIND_LABEL: Record<Exclude<TermKind, "universo">, string> = {
  estagio: "Estágio",
  atributo: "Atributo",
  tipo: "Tipo",
  familia: "Família",
  grupo: "Grupo",
};
const TTL = 5 * 60 * 1000;

let cache: { at: number; rows: Promise<Row[]> } | null = null;

function load() {
  if (cache && Date.now() - cache.at < TTL) return cache.rows;
  const rows = Promise.all([
    db.media.findMany({ select: { slug: true, name: true, nameJp: true, kind: true, color: true } }),
    db.stage.findMany({ select: { slug: true, name: true, nameJp: true, nameEn: true, color: true } }),
    db.attribute.findMany({ select: { slug: true, name: true, nameJp: true, color: true } }),
    db.digimonType.findMany({ select: { slug: true, name: true, nameJp: true } }),
    db.family.findMany({ select: { slug: true, name: true, nameJp: true, abbr: true, color: true } }),
    db.group.findMany({ select: { slug: true, name: true, nameJp: true } }),
  ]).then(([media, stages, attrs, types, families, groups]): Row[] => [
    ...media.map((m) => ({ kind: "universo" as const, slug: m.slug, name: m.name, nameJp: m.nameJp, color: m.color, mediaKind: m.kind })),
    ...stages.map((s) => ({ kind: "estagio" as const, slug: s.slug, name: s.name, nameJp: s.nameJp, extra: s.nameEn, color: s.color })),
    ...attrs.map((a) => ({ kind: "atributo" as const, slug: a.slug, name: a.name, nameJp: a.nameJp, color: a.color })),
    ...types.map((ty) => ({ kind: "tipo" as const, slug: ty.slug, name: ty.name, nameJp: ty.nameJp })),
    ...families.map((f) => ({ kind: "familia" as const, slug: f.slug, name: f.name, nameJp: f.nameJp, extra: f.abbr, color: f.color })),
    ...groups.map((g) => ({ kind: "grupo" as const, slug: g.slug, name: g.name, nameJp: g.nameJp })),
  ]);
  cache = { at: Date.now(), rows };
  rows.catch(() => (cache = null));
  return rows;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export async function termSearch(q: string, { t, ln }: I18n, limit = 6): Promise<TermResult[]> {
  const term = norm(q.trim());
  if (term.length < 2) return [];
  const rows = await load();
  return rows
    .map((r) => {
      const names = [r.name, t(r.name), r.nameJp, r.extra].filter((x): x is string => !!x).map(norm);
      const score = names.includes(term) ? 0 : names.some((n) => n.startsWith(term)) ? 1 : names.some((n) => n.includes(term)) ? 2 : -1;
      return { r, score };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => a.score - b.score || a.r.name.length - b.r.name.length)
    .slice(0, limit)
    .map(({ r }) => ({
      kind: r.kind,
      href: `${BASE[r.kind]}/${r.slug}`,
      label: ln(r),
      sub: r.kind === "universo" ? t(MEDIA_KINDS[mediaKindOf(r.mediaKind ?? "")].label) : t(KIND_LABEL[r.kind]),
      color: r.color ?? null,
    }));
}
