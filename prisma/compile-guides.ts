import { createPrisma } from "./client";

const prisma = createPrisma();

const label = (title: string) => title.match(/\(([^()]+)\)\s*$/)?.[1] ?? title;

async function main() {
  const own = await prisma.source.findFirstOrThrow({ where: { kind: "own" }, select: { id: true } });
  const guides = await prisma.source.findMany({ where: { kind: "community" }, select: { id: true, title: true } });
  for (const g of guides) {
    const name = label(g.title);
    const [reqBasis, reqPlain, ctxBasis, ctxPlain, edges, features] = await prisma.$transaction([
      prisma.evolutionContext.updateMany({ where: { requirementsSourceId: g.id, requirementsBasis: { not: null } }, data: { requirementsSourceId: own.id } }),
      prisma.evolutionContext.updateMany({ where: { requirementsSourceId: g.id }, data: { requirementsSourceId: own.id, requirementsBasis: name } }),
      prisma.evolutionContext.updateMany({ where: { sourceId: g.id, basis: { not: null } }, data: { sourceId: own.id } }),
      prisma.evolutionContext.updateMany({ where: { sourceId: g.id }, data: { sourceId: own.id, basis: name } }),
      prisma.evolution.updateMany({ where: { sourceId: g.id }, data: { sourceId: own.id } }),
      prisma.mediaFeature.updateMany({ where: { sourceId: g.id }, data: { sourceId: own.id } }),
    ]);
    console.log(`${name}: ${reqBasis.count + reqPlain.count} requisitos, ${ctxBasis.count + ctxPlain.count} evoluções nos jogos, ${edges.count} ligações e ${features.count} textos passaram para a Digimon Database.`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
