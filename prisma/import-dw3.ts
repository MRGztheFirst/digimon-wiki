import { createPrisma } from "./client";
import { DW3_EVOLUTIONS, DW3_MEDIA } from "./seed-data/dw3";
import { OWN_SOURCE } from "../src/lib/own-source";

const prisma = createPrisma();
const DRY = process.argv.includes("--dry");
const DW3_BASIS = "dois guias de jogadores";

async function main() {
  const media = await prisma.media.findUniqueOrThrow({ where: { slug: DW3_MEDIA }, select: { id: true } });
  const names = [...new Set(Object.entries(DW3_EVOLUTIONS).flatMap(([rookie, rules]) => [rookie, ...rules.map(([form]) => form)]))];
  const digimon = await prisma.digimon.findMany({ where: { name: { in: names } }, select: { id: true, name: true } });
  const byName = new Map(digimon.map((d) => [d.name, d.id]));
  const lost = names.filter((n) => !byName.has(n));
  if (lost.length) throw new Error(`Digimon não encontrados: ${lost.join(", ")}`);

  const found = await prisma.source.findFirst({ where: { title: OWN_SOURCE.title }, select: { id: true } });
  const source = DRY
    ? found
    : found
      ? await prisma.source.update({ where: { id: found.id }, data: OWN_SOURCE, select: { id: true } })
      : await prisma.source.create({ data: OWN_SOURCE, select: { id: true } });
  const sourceId = source?.id ?? null;

  let added = 0;
  let filled = 0;
  for (const [rookie, rules] of Object.entries(DW3_EVOLUTIONS)) {
    for (const [form, requirements] of rules) {
      const fromId = byName.get(rookie)!;
      const toId = byName.get(form)!;
      const evolution = await prisma.evolution.findFirst({ where: { fromId, toId, kind: "normal" }, select: { id: true, sourceId: true } });
      const context = evolution ? await prisma.evolutionContext.findUnique({ where: { evolutionId_mediaId: { evolutionId: evolution.id, mediaId: media.id } }, select: { id: true, sourceId: true } }) : null;
      if (!context) added++;
      filled++;
      if (DRY) continue;
      const evolutionId = evolution
        ? evolution.id
        : (await prisma.evolution.create({ data: { fromId, toId, kind: "normal", status: "official", imported: true, sourceId }, select: { id: true } })).id;
      if (evolution && evolution.sourceId === null) await prisma.evolution.update({ where: { id: evolutionId }, data: { sourceId } });
      await prisma.evolutionContext.upsert({
        where: { evolutionId_mediaId: { evolutionId, mediaId: media.id } },
        create: { evolutionId, mediaId: media.id, status: "media", sourceId, requirements, requirementsSourceId: sourceId, requirementsBasis: DW3_BASIS },
        update: { requirements, requirementsSourceId: sourceId, requirementsBasis: DW3_BASIS,...(context?.sourceId === null ? { sourceId } : {}) },
      });
    }
  }
  console.log(`DW3: ${added} evoluções novas, requisitos em ${filled}.`);
}

main().finally(() => prisma.$disconnect());
