import { readFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { digimonLookup } from "./import-tamerdex";

const prisma = createPrisma();

const FILE = path.join(__dirname, ".cache", "rearise", "pages.json");
const MEDIA = "digimon-rearise";
const NAME = "Digimon ReArise Wiki";
const SOURCE = {
  title: NAME,
  url: "https://digimonrearise.fandom.com/wiki/Digimon_ReArise_Wiki",
  publisher: "Fandom",
  kind: "community",
  notes: "Wiki de jogadores de Digimon ReArise, com as linhas de evolução por personalidade.",
};
const BASIS = `${NAME} · Wikimon`;
const ALIASES: Record<string, string> = { RyzeGreymon: "RizeGreymon", MachGaomon: "MachGaogamon", Myotismon: "Vamdemon" };

function lines(text: string) {
  const start = text.indexOf("== Evolution Lines");
  if (start < 0) return [];
  const table = text.slice(start, text.indexOf("|}", start));
  return table
    .split(/\n\|-/)
    .slice(1)
    .map((row) => {
      const cells = row
        .split(/\n\|\|?/)
        .map((c) => c.replace(/\[\[File:[^\]]*\]\]/g, "").trim().split("\n")[0].trim())
        .filter(Boolean);
      return { personality: cells[0], chain: cells.slice(1).filter((c) => !/^(n\/?a|-|\?)$/i.test(c) && !c.startsWith("[[")) };
    })
    .filter((r) => r.personality && r.chain.length > 1);
}

async function main() {
  const pages: Record<string, string | null> = JSON.parse(await readFile(FILE, "utf8"));
  const edges = new Map<string, { from: string; to: string; personalities: Set<string> }>();
  for (const text of Object.values(pages)) {
    for (const { personality, chain } of lines(text ?? "")) {
      for (let i = 1; i < chain.length; i++) {
        const key = `${chain[i - 1]}>${chain[i]}`;
        const e = edges.get(key) ?? { from: chain[i - 1], to: chain[i], personalities: new Set<string>() };
        e.personalities.add(personality);
        edges.set(key, e);
      }
    }
  }

  const { lookup, nameById } = await digimonLookup(prisma);
  const unresolved = new Set<string>();
  const resolve = (raw: string) => {
    const id = lookup(ALIASES[raw] ?? raw) ?? lookup(raw.replace(/\s*\((\w+)\)$/, " ($1)").replace(/(\S)\(/, "$1 ("));
    if (id === undefined) unresolved.add(raw);
    return id;
  };

  const media = await prisma.media.findUniqueOrThrow({ where: { slug: MEDIA }, select: { id: true } });
  const wikimon = (await prisma.source.findMany({ where: { kind: "wikimon" }, select: { id: true } })).map((s) => s.id);
  const own = await prisma.source.findFirstOrThrow({ where: { kind: "own" }, select: { id: true } });
  const found = await prisma.source.findFirst({ where: { title: SOURCE.title } });
  if (found) await prisma.source.update({ where: { id: found.id }, data: SOURCE });
  else await prisma.source.create({ data: SOURCE });

  const contexts = await prisma.evolutionContext.findMany({
    where: { mediaId: media.id },
    select: { id: true, sourceId: true, requirements: true, evolution: { select: { id: true, fromId: true, toId: true, sourceId: true } } },
  });
  const byPair = new Map(contexts.map((c) => [`${c.evolution.fromId}-${c.evolution.toId}`, c]));

  let confirmed = 0;
  let moved = 0;
  let created = 0;
  let filled = 0;
  const done = new Set<string>();
  for (const e of edges.values()) {
    const [from, to] = [resolve(e.from), resolve(e.to)];
    if (from === undefined || to === undefined || from === to || done.has(`${from}-${to}`)) continue;
    done.add(`${from}-${to}`);
    const req = `Personality: ${[...e.personalities].sort().join(" / ")}`;
    const c = byPair.get(`${from}-${to}`);
    if (c) {
      if (c.sourceId !== null && wikimon.includes(c.sourceId)) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { sourceId: own.id, basis: BASIS } });
        confirmed++;
      }
      if (c.evolution.sourceId !== null && wikimon.includes(c.evolution.sourceId)) {
        await prisma.evolution.update({ where: { id: c.evolution.id }, data: { sourceId: own.id } });
        moved++;
      }
      if (!c.requirements) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: req, requirementsSourceId: own.id, requirementsBasis: NAME } });
        filled++;
      }
      continue;
    }
    const evolution =
      (await prisma.evolution.findFirst({ where: { fromId: from, toId: to, kind: "normal" }, select: { id: true } })) ??
      (await prisma.evolution.create({ data: { fromId: from, toId: to, kind: "normal", status: "official", sourceId: own.id, imported: true }, select: { id: true } }));
    await prisma.evolutionContext.create({
      data: { evolutionId: evolution.id, mediaId: media.id, status: "media", sourceId: own.id, basis: NAME, requirements: req, requirementsSourceId: own.id, requirementsBasis: NAME },
    });
    created++;
    filled++;
    console.log(`  Nova: ${nameById.get(from)} > ${nameById.get(to)}`);
  }

  console.log(`ReArise: ${edges.size} ligações lidas; ${confirmed} evoluções e ${moved} ligações da árvore confirmadas no wiki e no Wikimon.`);
  console.log(`  ${created} evoluções novas; ${filled} requisitos de personalidade.`);
  if (unresolved.size) console.log(`  Sem correspondência: ${[...unresolved].join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
