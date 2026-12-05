import { createPrisma } from "./client";
import { OWN_SOURCE } from "../src/lib/own-source";

type Prisma = ReturnType<typeof createPrisma>;

const BASIS = "Tamerdex · Wikimon";

export async function compileOwn(prisma: Prisma) {
  const [tamerdex, wikimon] = await Promise.all([
    prisma.source.findFirst({ where: { title: "Tamerdex" }, select: { id: true } }),
    prisma.source.findMany({ where: { kind: "wikimon" }, select: { id: true } }),
  ]);
  if (!tamerdex) return;
  const found = await prisma.source.findFirst({ where: { title: OWN_SOURCE.title } });
  const own = found ? await prisma.source.update({ where: { id: found.id }, data: OWN_SOURCE }) : await prisma.source.create({ data: OWN_SOURCE });
  const { count } = await prisma.evolutionContext.updateMany({
    where: { sourceId: { in: wikimon.map((w) => w.id) }, requirementsSourceId: tamerdex.id },
    data: { sourceId: own.id, basis: BASIS },
  });
  const total = await prisma.evolutionContext.count({ where: { sourceId: own.id, basis: BASIS } });
  console.log(`Compilado pela equipe: ${count} evoluções novas cruzadas entre Tamerdex e Wikimon (${total} no total).`);
  const edges = await prisma.evolution.updateMany({
    where: {
      sourceId: { in: wikimon.map((w) => w.id) },
      contexts: { some: { OR: [{ sourceId: own.id, basis: BASIS }, { sourceId: tamerdex.id }, { requirementsSourceId: tamerdex.id }] } },
    },
    data: { sourceId: own.id },
  });
  console.log(`Ligações da árvore confirmadas no Tamerdex e no Wikimon: ${edges.count} passaram para a fonte própria.`);
  const guide = await prisma.source.findFirst({ where: { title: { contains: "SydMontague" } }, select: { id: true } });
  const guides = [own.id, ...(guide ? [guide.id] : [])];
  const guided = await prisma.evolution.updateMany({
    where: {
      sourceId: { in: wikimon.map((w) => w.id) },
      contexts: { some: { OR: [{ sourceId: { in: guides } }, { requirementsSourceId: { in: guides } }] } },
    },
    data: { sourceId: own.id },
  });
  console.log(`Ligações da árvore confirmadas nos guias de DW1 e DW3 e no Wikimon: ${guided.count} passaram para a fonte própria.`);
}

if (require.main === module) {
  const prisma = createPrisma();
  compileOwn(prisma)
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
