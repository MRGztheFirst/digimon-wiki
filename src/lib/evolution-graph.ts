import "server-only";
import { db } from "./db";
import type { GraphData, GEdge, GNode } from "./graph-types";
import { getI18n } from "@/i18n/server";
import { DW1_MEDIA, dw1Breakdown } from "./dw1";
import { isVpetText, vpetText } from "./vpet-terms";

const nodeSelect = {
  id: true,
  slug: true,
  name: true,
  nameJp: true,
  imageUrl: true,
  stage: { select: { name: true, nameEn: true, nameJp: true, order: true, color: true, isSpecial: true } },
  attribute: { select: { name: true, color: true, slug: true } },
} as const;

const edgeInclude = {
  from: { select: { name: true } },
  to: { select: { name: true } },
  partners: { select: { digimonId: true } },
  source: { select: { title: true, url: true } },
  contexts: {
    include: {
      media: { select: { id: true, slug: true, name: true, nameJp: true, kind: true } },
      source: { select: { title: true, url: true } },
      requirementsSource: { select: { title: true, url: true } },
    },
  },
} as const;

type RawEdge = Awaited<ReturnType<typeof fetchEdges>>[number];

function fetchEdges(where: object) {
  return db.evolution.findMany({ where, include: edgeInclude });
}

type I18n = Awaited<ReturnType<typeof getI18n>>;

function toEdge(e: RawEdge, { td, ln, locale }: I18n, vpet: (req: string) => string): GEdge {
  return {
    id: e.id,
    from: e.fromId,
    to: e.toId,
    kind: e.kind,
    status: e.status,
    imported: e.imported,
    partners: e.partners.map((p) => p.digimonId),
    requirements: td(e.requirements),
    notes: td(e.notes),
    source: e.source,
    contexts: e.contexts.map((c) => ({
      mediaId: c.media.id,
      mediaSlug: c.media.slug,
      mediaName: ln(c.media),
      mediaKind: c.media.kind,
      requirements: c.requirements && isVpetText(c) ? vpet(c.requirements) : td(c.requirements),
      notes: td(c.notes),
      status: c.status,
      source: (c.requirements && c.requirementsSource) || c.source,
      basis: c.requirements && c.requirementsSource && c.requirementsBasis ? c.requirementsBasis.split(" · ").map((b) => td(b)).join(", ") : null,
      dw1: c.media.slug === DW1_MEDIA ? dw1Breakdown(e.from.name, e.to.name, c.requirements, locale) : null,
    })),
  };
}

const IMPORTED_NODE_BUDGET = 40;

export async function buildEvolutionGraph(rootId: number, { mediaId = null, maxDepth = 12 }: { mediaId?: number | null; maxDepth?: number } = {}): Promise<GraphData> {
  const [i18n, vpet] = await Promise.all([getI18n(), vpetText()]);
  const { locale, t, ln, dn, dnAlt } = i18n;
  const edges = new Map<number, GEdge>();
  const nodeIds = new Set<number>([rootId]);

  async function walk(direction: "up" | "down", imported: boolean | null, depthLimit: number, start: number[] = [rootId]) {
    let frontier = [...start];
    const seen = new Set<number>(frontier);
    for (let depth = 0; depth < depthLimit && frontier.length; depth++) {
      const scope = imported === null ? { contexts: { some: { mediaId: mediaId! } } } : { imported };
      const where =
        direction === "up"
          ? { ...scope, toId: { in: frontier } }
          : { ...scope, OR: [{ fromId: { in: frontier } }, { partners: { some: { digimonId: { in: frontier } } } }] };
      const rows = await fetchEdges(where);
      if (imported && depth > 0) {
        const fresh = new Set(rows.flatMap((r) => [r.fromId, r.toId]).filter((id) => !nodeIds.has(id)));
        if (nodeIds.size + fresh.size > IMPORTED_NODE_BUDGET) break;
      }
      const next: number[] = [];
      for (const r of rows) {
        edges.set(r.id, toEdge(r, i18n, vpet));
        nodeIds.add(r.fromId);
        nodeIds.add(r.toId);
        r.partners.forEach((p) => nodeIds.add(p.digimonId));
        const reached = direction === "up" ? [r.fromId, ...r.partners.map((p) => p.digimonId)] : [r.toId];
        for (const id of reached) {
          if (!seen.has(id)) {
            seen.add(id);
            next.push(id);
          }
        }
      }
      frontier = next;
    }
    return seen;
  }

  if (mediaId != null) {
    await walk("up", null, maxDepth);
    await walk("down", null, maxDepth);
  } else {
    await walk("up", false, maxDepth);
    await walk("down", false, maxDepth);
    const ancestors = await walk("up", true, 2);
    const descendants = await walk("down", true, 2);
    await walk("up", false, maxDepth, [...ancestors]);
    await walk("down", false, maxDepth, [...descendants]);
  }

  const rows = await db.digimon.findMany({ where: { id: { in: [...nodeIds] } }, select: nodeSelect });
  const nodes: GNode[] = rows.map((d) => ({
    id: d.id,
    slug: d.slug,
    name: dn(d),
    nameJp: dnAlt(d),
    imageUrl: d.imageUrl,
    stageName: d.stage ? ln(d.stage) : t("Sem estágio"),
    stageNameEn: locale === "en" ? null : d.stage?.nameEn ?? null,
    stageOrder: d.stage?.order ?? 999,
    stageColor: d.stage?.color ?? "#64748b",
    stageSpecial: d.stage?.isSpecial ?? false,
    attrName: d.attribute ? t(d.attribute.name).split(" (")[0] : null,
    attrSlug: d.attribute?.slug ?? null,
    attrColor: d.attribute?.color ?? null,
  }));

  return { rootId, nodes, edges: [...edges.values()] };
}
