import { createPrisma } from "./client";
import { DW3_EVOLUTIONS, DW3_MEDIA } from "./seed-data/dw3";

const prisma = createPrisma();
const DRY = process.argv.includes("--dry");

async function main() {
  const media = await prisma.media.findUniqueOrThrow({ where: { slug: DW3_MEDIA }, select: { id: true } });
  const names = [...new Set(Object.entries(DW3_EVOLUTIONS).flatMap(([rookie, rules]) => [rookie, ...rules.map(([form]) => form)]))];
  const digimon = await prisma.digimon.findMany({ where: { name: { in: names } }, select: { id: true, name: true } });
  const byName = new Map(digimon.map((d) => [d.name, d.id]));
  const lost = names.filter((n) => !byName.has(n));
  if (lost.length) throw new Error(`Digimon não encontrados: ${lost.join(", ")}`);

  let added = 0;
  let filled = 0;
  for (const [rookie, rules] of Object.entries(DW3_EVOLUTIONS)) {
    for (const [form, requirements] of rules) {
      const fromId = byName.get(rookie)!;
      const toId = byName.get(form)!;
      const found = await prisma.evolution.findFirst({ where: { fromId, toId, kind: "normal" }, select: { id: true } });
      const context = found ? await prisma.evolutionContext.findUnique({ where: { evolutionId_mediaId: { evolutionId: found.id, mediaId: media.id } }, select: { id: true } }) : null;
      if (!context) added++;
      filled++;
      if (DRY) continue;
      const evolution = found ?? (await prisma.evolution.create({ data: { fromId, toId, kind: "normal", status: "official", imported: true }, select: { id: true } }));
      await prisma.evolutionContext.upsert({
        where: { evolutionId_mediaId: { evolutionId: evolution.id, mediaId: media.id } },
        create: { evolutionId: evolution.id, mediaId: media.id, status: "media", requirements, requirementsSourceId: null },
        update: { requirements, requirementsSourceId: null },
      });
    }
  }
  console.log(`DW3: ${added} evoluções novas, requisitos em ${filled}.`);
}

main().finally(() => prisma.$disconnect());
