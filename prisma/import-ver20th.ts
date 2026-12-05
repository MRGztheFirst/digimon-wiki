import { readFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { digimonLookup } from "./import-tamerdex";

const prisma = createPrisma();

const FILE = path.join(__dirname, ".cache", "ver20th", "special-eggs---jogress.csv");
const MEDIA = "digital-monster-ver-20th";
const NAME = "linkwrighton";
const SOURCE = {
  title: "Digimon Ver. 20th Charts & Info (linkwrighton)",
  url: "https://docs.google.com/spreadsheets/d/1tm6bawqCNAUPnP5UweMPqGUzn_2S6SEnxamy_WPjYCc",
  publisher: "With the Will",
  kind: "community",
  notes: "Planilha de jogador com as linhas de ovos especiais e os Jogress do Digital Monster Ver.20th.",
};
const BASIS = `${NAME} · Wikimon`;
const ALIASES: Record<string, string> = { Tunomon: "Tsunomon", Ageisdramon: "Aegisdramon" };
const RULES = {
  main: { perfect: "Battles 15+ · Win ratio 80%+", ultimate: "Care mistakes 0-2" },
  alternate: { perfect: "Battles 15+ · Win ratio 80%+", ultimate: "Care mistakes 3+ · Battles 100+" },
};

function csv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let f = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        f += '"';
        i++;
      } else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(f);
      f = "";
    } else if (c === "\n") {
      row.push(f);
      rows.push(row);
      row = [];
      f = "";
    } else f += c;
  }
  row.push(f);
  rows.push(row);
  return rows.map((r) => r.map((x) => x.replace(/\s+/g, " ").trim()));
}

type Edge = { from: string; to: string; req: string | null };

async function main() {
  const rows = csv(await readFile(FILE, "utf8"));
  const edges: Edge[] = [];
  let mode: keyof typeof RULES | "jogress" = "main";
  for (const r of rows) {
    if (r[1]?.includes("Alternate Branch")) mode = "alternate";
    if (r[1] === "Jogress" && r[2] === "1st Digimon") {
      mode = "jogress";
      continue;
    }
    if (mode === "jogress") {
      if (r[1] && r[2] && r[3]) {
        const req = `Jogress: ${r[2].replace(/\s*\(Ver\. \d\)/, "")} + ${r[3].replace(/\s*\(Ver\. \d\)/, "")} · Tag battles 5+`;
        edges.push({ from: r[2], to: r[1], req }, { from: r[3], to: r[1], req });
      }
      continue;
    }
    if (!r[1] || !r[2] || !r[7] || r[1] === "Digiegg") continue;
    const chain = r.slice(2, 8);
    for (let i = 1; i < chain.length; i++) {
      const req = i === 4 ? RULES[mode].perfect : i === 5 ? RULES[mode].ultimate : null;
      edges.push({ from: chain[i - 1], to: chain[i], req });
    }
  }

  const { lookup, nameById } = await digimonLookup(prisma);
  const unresolved = new Set<string>();
  const resolve = (raw: string) => {
    const name = raw.replace(/\s*\(Ver\. \d\)/, "").trim();
    const id = lookup(ALIASES[name] ?? name);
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
    select: { id: true, sourceId: true, requirements: true, evolution: { select: { id: true, fromId: true, toId: true, kind: true, sourceId: true } } },
  });

  let confirmed = 0;
  let moved = 0;
  let created = 0;
  let filled = 0;
  const done = new Set<string>();
  for (const e of edges) {
    const [from, to] = [resolve(e.from), resolve(e.to)];
    if (from === undefined || to === undefined || from === to || done.has(`${from}-${to}`)) continue;
    done.add(`${from}-${to}`);
    const matches = contexts.filter((c) => c.evolution.fromId === from && c.evolution.toId === to);
    for (const c of matches) {
      if (c.sourceId !== null && wikimon.includes(c.sourceId)) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { sourceId: own.id, basis: BASIS } });
        confirmed++;
      }
      if (c.evolution.sourceId !== null && wikimon.includes(c.evolution.sourceId)) {
        await prisma.evolution.update({ where: { id: c.evolution.id }, data: { sourceId: own.id } });
        moved++;
      }
      if (e.req && !c.requirements) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: e.req, requirementsSourceId: own.id, requirementsBasis: NAME } });
        filled++;
      }
    }
    if (matches.length) continue;
    const evolution =
      (await prisma.evolution.findFirst({ where: { fromId: from, toId: to, kind: "normal" }, select: { id: true } })) ??
      (await prisma.evolution.create({ data: { fromId: from, toId: to, kind: "normal", status: "official", sourceId: own.id, imported: true }, select: { id: true } }));
    await prisma.evolutionContext.create({
      data: { evolutionId: evolution.id, mediaId: media.id, status: "media", sourceId: own.id, basis: NAME, requirements: e.req, requirementsSourceId: e.req ? own.id : null, requirementsBasis: e.req ? NAME : null },
    });
    created++;
    if (e.req) filled++;
    console.log(`  Nova: ${nameById.get(from)} > ${nameById.get(to)}`);
  }

  console.log(`Ver.20th: ${edges.length} ligações lidas; ${confirmed} evoluções e ${moved} ligações da árvore confirmadas na planilha e no Wikimon.`);
  console.log(`  ${created} evoluções novas; ${filled} requisitos.`);
  if (unresolved.size) console.log(`  Sem correspondência: ${[...unresolved].join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
