import { createPrisma } from "./client";
import { DW1_MEDIA, DW1_MISSING, DW1_NOT_IN_GAME, DW1_RULES, DW1_SOURCE, DW1_STORY, DW1_STORY_PAIRS, dw1Confirmed, dw1Requirement } from "../src/lib/dw1";
import { OWN_SOURCE } from "../src/lib/own-source";

type Prisma = ReturnType<typeof createPrisma>;

const DW1_BASIS = "SydMontague · Wikimon";

const key = (from: string, to: string) => `${from} → ${to}`;

export async function importDw1(prisma: Prisma) {
  const media = await prisma.media.findUnique({ where: { slug: DW1_MEDIA }, select: { id: true } });
  if (!media) return;
  const found = await prisma.source.findFirst({ where: { title: DW1_SOURCE.title } });
  const source = found
    ? await prisma.source.update({ where: { id: found.id }, data: DW1_SOURCE })
    : await prisma.source.create({ data: DW1_SOURCE });
  const ownFound = await prisma.source.findFirst({ where: { title: OWN_SOURCE.title } });
  const own = ownFound
    ? await prisma.source.update({ where: { id: ownFound.id }, data: OWN_SOURCE })
    : await prisma.source.create({ data: OWN_SOURCE });

  const added: string[] = [];
  for (const [from, to] of DW1_MISSING) {
    const [a, b] = await Promise.all([prisma.digimon.findFirst({ where: { name: from } }), prisma.digimon.findFirst({ where: { name: to } })]);
    if (!a || !b) continue;
    const evolution =
      (await prisma.evolution.findUnique({ where: { fromId_toId_kind: { fromId: a.id, toId: b.id, kind: "normal" } } })) ??
      (await prisma.evolution.create({ data: { fromId: a.id, toId: b.id, kind: "normal", status: "official", sourceId: source.id } }));
    const exists = await prisma.evolutionContext.findUnique({ where: { evolutionId_mediaId: { evolutionId: evolution.id, mediaId: media.id } } });
    if (exists) continue;
    await prisma.evolutionContext.create({ data: { evolutionId: evolution.id, mediaId: media.id, status: "media", sourceId: source.id } });
    added.push(key(from, to));
  }

  const contexts = await prisma.evolutionContext.findMany({
    where: { mediaId: media.id },
    select: {
      id: true,
      requirements: true,
      notes: true,
      sourceId: true,
      requirementsSourceId: true,
      requirementsBasis: true,
      evolution: { select: { id: true, imported: true, from: { select: { name: true } }, to: { select: { name: true } } } },
    },
  });
  const notInGame = new Set(DW1_NOT_IN_GAME.map(([f, t]) => key(f, t)));
  const story = new Set(DW1_STORY_PAIRS.map(([f, t]) => key(f, t)));
  let filled = 0;
  const removed: string[] = [];
  const manual: string[] = [];
  const missing: string[] = [];
  for (const c of contexts) {
    const pair = key(c.evolution.from.name, c.evolution.to.name);
    if (notInGame.has(pair)) {
      await prisma.evolutionContext.delete({ where: { id: c.id } });
      const left = await prisma.evolutionContext.count({ where: { evolutionId: c.evolution.id } });
      if (!left && c.evolution.imported) await prisma.evolution.delete({ where: { id: c.evolution.id } });
      removed.push(pair);
      continue;
    }
    if (story.has(pair)) {
      if (c.notes !== DW1_STORY.pt) await prisma.evolutionContext.update({ where: { id: c.id }, data: { notes: DW1_STORY.pt } });
      continue;
    }
    const req = dw1Requirement(c.evolution.from.name, c.evolution.to.name);
    if (!req) {
      missing.push(pair);
      continue;
    }
    if (c.requirements && c.sourceId !== source.id) {
      manual.push(pair);
      continue;
    }
    const confirmed = dw1Confirmed(c.evolution.from.name, c.evolution.to.name);
    const requirementsSourceId = confirmed ? own.id : source.id;
    const requirementsBasis = confirmed ? DW1_BASIS : null;
    if (c.requirements === req.pt && c.sourceId === source.id && c.requirementsSourceId === requirementsSourceId && c.requirementsBasis === requirementsBasis) continue;
    await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: req.pt, sourceId: source.id, requirementsSourceId, requirementsBasis } });
    filled++;
  }
  await prisma.mediaFeature.updateMany({ where: { mediaId: media.id, category: "requirements" }, data: { body: DW1_RULES, sourceId: source.id } });

  console.log(`Digimon World: requisitos preenchidos em ${filled} contextos.`);
  if (added.length) console.log(`Evoluções do guia que faltavam: ${added.join(", ")}.`);
  if (removed.length) console.log(`Removidas por não existirem no jogo segundo o guia: ${removed.join(", ")}.`);
  if (manual.length) console.log(`Mantidos por já terem requisito escrito à mão: ${manual.join(", ")}.`);
  if (missing.length) console.log(`Sem requisito no guia: ${missing.join(", ")}.`);
}

if (require.main === module) {
  const prisma = createPrisma();
  importDw1(prisma)
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
