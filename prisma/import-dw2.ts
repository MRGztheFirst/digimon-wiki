import { createPrisma } from "./client";

const prisma = createPrisma();

const MEDIA = "digimon-world-2";
const SOURCE = {
  title: "Digimon World 2 (StrategyWiki)",
  url: "https://strategywiki.org/wiki/Digimon_World_2/Digivolving",
  publisher: "StrategyWiki",
  kind: "community",
  notes: "Guia de Digimon World 2 com o nível de evolução de cada estágio.",
};
const NAME = "StrategyWiki";
const LEVELS: Record<string, string> = {
  "novato>campeao": "EL 11 · branch set by DP",
  "campeao>perfeito": "EL 21 · branch set by DP",
  "perfeito>mega": "EL 31 · branch set by DP",
};

async function main() {
  const own = await prisma.source.findFirstOrThrow({ where: { kind: "own" }, select: { id: true } });
  const found = await prisma.source.findFirst({ where: { title: SOURCE.title } });
  if (found) await prisma.source.update({ where: { id: found.id }, data: SOURCE });
  else await prisma.source.create({ data: SOURCE });
  const contexts = await prisma.evolutionContext.findMany({
    where: { media: { slug: MEDIA }, evolution: { kind: "normal" }, OR: [{ requirements: null }, { requirements: "" }] },
    select: { id: true, evolution: { select: { from: { select: { stage: { select: { slug: true } } } }, to: { select: { stage: { select: { slug: true } } } } } } },
  });
  let filled = 0;
  for (const c of contexts) {
    const req = LEVELS[`${c.evolution.from.stage?.slug}>${c.evolution.to.stage?.slug}`];
    if (!req) continue;
    await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: req, requirementsSourceId: own.id, requirementsBasis: NAME } });
    filled++;
  }
  console.log(`World 2: nível de evolução preenchido em ${filled} evoluções.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
