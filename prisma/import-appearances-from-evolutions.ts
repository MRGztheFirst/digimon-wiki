import { createPrisma } from "./client";

const prisma = createPrisma();
const dry = process.argv.includes("--dry");

const STAT_GAMES: Record<string, { media: string; source: string }> = {
  "cyber-sleuth": { media: "digimon-story-cyber-sleuth", source: "Digimon Database" },
  "time-stranger": { media: "digimon-story-time-stranger", source: "Digimon Database" },
  "sunburst-moonlight": { media: "digimon-story-sunburst-moonlight", source: "Wikimon" },
  "super-xros-wars": { media: "digimon-story-super-xros-wars", source: "Wikimon" },
};

type Row = { digimonId: number; mediaId: number; sourceId: number };

async function main() {
  const before = await prisma.appearance.count();
  console.log("Aparições antes:", before);

  const fromEvolutions = await prisma.$queryRaw<{ digimonId: number; mediaId: number; sourceId: number }[]>`
    SELECT inv.dig AS digimonId, inv.mediaId AS mediaId, MIN(inv.sourceId) AS sourceId
    FROM (
      SELECT ec.mediaId, e.fromId AS dig, ec.sourceId FROM EvolutionContext ec JOIN Evolution e ON e.id = ec.evolutionId
      UNION ALL
      SELECT ec.mediaId, e.toId AS dig, ec.sourceId FROM EvolutionContext ec JOIN Evolution e ON e.id = ec.evolutionId
    ) inv
    JOIN Media m ON m.id = inv.mediaId
    WHERE m.kind <> 'card' AND inv.sourceId IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM Appearance a WHERE a.mediaId = inv.mediaId AND a.digimonId = inv.dig)
    GROUP BY inv.dig, inv.mediaId`;

  const rows = new Map<string, Row>();
  for (const r of fromEvolutions) rows.set(`${r.digimonId}:${r.mediaId}`, { digimonId: Number(r.digimonId), mediaId: Number(r.mediaId), sourceId: Number(r.sourceId) });
  const viaEvolutions = rows.size;

  for (const [game, { media, source }] of Object.entries(STAT_GAMES)) {
    const m = await prisma.media.findUnique({ where: { slug: media }, select: { id: true } });
    const s = await prisma.source.findFirst({ where: { title: source }, select: { id: true } });
    if (!m || !s) throw new Error(`Obra ou fonte não encontrada: ${media} / ${source}`);
    const stats = await prisma.gameStats.findMany({ where: { game, digimon: { appearances: { none: { mediaId: m.id } } } }, select: { digimonId: true } });
    for (const { digimonId } of stats) {
      const key = `${digimonId}:${m.id}`;
      if (!rows.has(key)) rows.set(key, { digimonId, mediaId: m.id, sourceId: s.id });
    }
  }

  const list = [...rows.values()];
  const media = new Map((await prisma.media.findMany({ select: { id: true, name: true } })).map((m) => [m.id, m.name]));
  const names = new Map((await prisma.digimon.findMany({ select: { id: true, name: true } })).map((d) => [d.id, d.name]));
  const byMedia = new Map<number, string[]>();
  for (const r of list) byMedia.set(r.mediaId, [...(byMedia.get(r.mediaId) ?? []), names.get(r.digimonId)!]);
  for (const [id, digimon] of [...byMedia].sort((a, b) => b[1].length - a[1].length)) console.log(`${digimon.length}  ${media.get(id)}: ${digimon.sort().join(", ")}`);
  console.log(`Aparições novas: ${list.length} (${viaEvolutions} pelas evoluções, ${list.length - viaEvolutions} pelos status de jogo), em ${byMedia.size} obras.`);

  if (dry) return;
  await prisma.appearance.createMany({ data: list.map((r) => ({ ...r, status: "media" })) });
  const after = await prisma.appearance.count();
  console.log("Aparições depois:", after, after - before === list.length ? "(bate)" : "(NÃO BATE)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
