import "server-only";
import { db } from "@/lib/db";

export const CLASSIFICATION_BASIS = "Digimon Reference Book · Wikimon";
export const ATTACK_BASIS = "Digimon Reference Book · Tamerdex · Wikimon";
export const EDGE_BASIS = "Tamerdex · SydMontague · DigiKidult · r/Digimon · Digimon ReArise Wiki · linkwrighton · dois guias de jogadores · Wikimon";

export async function compiledData() {
  const own = await db.source.findFirst({ where: { kind: "own" }, select: { id: true } });
  const ownId = own?.id ?? -1;
  const [classification, attacks, edges, contexts, requirements] = await Promise.all([
    db.digimon.count({ where: { reviewStatus: "compiled" } }),
    db.attack.count({ where: { sourceId: ownId } }),
    db.evolution.count({ where: { sourceId: ownId } }),
    db.evolutionContext.groupBy({ by: ["mediaId", "basis"], where: { sourceId: ownId, basis: { not: null } }, _count: { _all: true } }),
    db.evolutionContext.groupBy({ by: ["mediaId", "requirementsBasis"], where: { requirementsSourceId: ownId }, _count: { _all: true } }),
  ]);
  const media = await db.media.findMany({
    where: { id: { in: [...new Set([...contexts, ...requirements].map((r) => r.mediaId))] } },
    select: { id: true, slug: true, name: true, nameJp: true, color: true },
  });
  const games = new Map(media.map((m) => [m.id, { media: m, bases: new Set<string>(), contexts: 0, requirements: 0 }]));
  const split = (b: string | null) => (b ? b.split(" · ") : []);
  for (const r of contexts) {
    const g = games.get(r.mediaId)!;
    g.contexts += r._count._all;
    split(r.basis).forEach((b) => g.bases.add(b));
  }
  for (const r of requirements) {
    const g = games.get(r.mediaId)!;
    g.requirements += r._count._all;
    split(r.requirementsBasis).forEach((b) => g.bases.add(b));
  }
  const sum = (rows: { _count: { _all: number } }[]) => rows.reduce((n, r) => n + r._count._all, 0);
  return {
    classification,
    attacks,
    edges,
    contexts: sum(contexts),
    requirements: sum(requirements),
    games: [...games.values()].sort((a, b) => b.requirements + b.contexts - (a.requirements + a.contexts)),
  };
}
