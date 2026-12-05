import { readFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { digimonLookup } from "./import-tamerdex";

const prisma = createPrisma();

const DIR = path.join(__dirname, ".cache", "survive");
const MEDIA = "digimon-survive";
const SOURCE = {
  title: "Digimon Survive Evolution Paths (r/Digimon)",
  url: "https://docs.google.com/spreadsheets/d/1RFQX6Yu039xvl5e-cfPaXIKbkylYrPXQsHE7NCKj32U",
  publisher: "r/Digimon",
  kind: "community",
  notes: "Planilha da comunidade com os caminhos de evolução de Digimon Survive.",
};
const NAME = "r/Digimon";
const BASIS = `${NAME} · Wikimon`;
const ALIASES: Record<string, string> = { Andiramon: "Andiramon (Deva)", Qinlongmon: "Qinglongmon", "Ceresmon Medium": "Ceresmon (Medium)" };
const TABS: { file: string; cols: [number, number, number, number][]  }[] = [
  { file: "partner-child-digimon.csv", cols: [[1, 2, -1, 11], [5, 6, 3, 11], [9, 10, 7, 11]] },
  { file: "recruited-child-digimon.csv", cols: [[1, 2, -1, 11], [5, 6, 3, 11], [9, 10, 7, 11]] },
  { file: "recruited-adult-digimon.csv", cols: [[1, 2, -1, 7], [5, 6, 3, 7]] },
  { file: "recruited-perfect-digimon.csv", cols: [[1, 2, -1, 3]] },
  { file: "partner-ultimate-digimon.csv", cols: [[1, 2, -1, 3]] },
];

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

function requirement(note: string) {
  const n = note.replace(/^Spoiler Content, Click cell to read\.\s*/i, "").trim();
  if (!n || /^no requirements$/i.test(n) || n.length > 80) return null;
  return /^(Moral|Harmony|Wrathful)\b(?! Ending)/.test(n) ? `Karma: ${n}` : n;
}

type Edge = { from: string; to: string; req: string | null };

function edges(rows: string[][], cols: [number, number, number, number][]) {
  const out: Edge[] = [];
  let base = "";
  let block: Record<number, Record<string, string>> = {};
  for (const r of rows) {
    if (r[0] && r[0] !== "Recruit" && !/ - |Notes|recruited|^$/i.test(r[0])) {
      base = r[0];
      block = {};
    }
    if (!base) continue;
    const defined: Edge[] = [];
    cols.forEach(([letterCol, nameCol, fromCol], level) => {
      const name = r[nameCol];
      const letter = r[letterCol];
      if (!name || !/^[A-Z]$/.test(letter ?? "")) return;
      (block[level] ??= {})[letter] = name;
      if (level === 0) defined.push({ from: base, to: name, req: null });
      else {
        const froms = (r[fromCol] ?? "").split("/").filter((l) => /^[A-Z]$/.test(l));
        for (const l of froms) {
          const prev = block[level - 1]?.[l];
          if (prev) defined.push({ from: prev, to: name, req: null });
        }
      }
    });
    const req = requirement(r[cols[0][3]] ?? "");
    const deepest = defined.at(-1)?.to;
    for (const e of defined) out.push({ ...e, req: req && e.to === deepest ? req : null });
  }
  return out;
}

async function main() {
  const all: Edge[] = [];
  for (const tab of TABS) all.push(...edges(csv(await readFile(path.join(DIR, tab.file), "utf8")), tab.cols));

  const { lookup, nameById } = await digimonLookup(prisma);
  const unresolved = new Set<string>();
  const resolve = (raw: string) => {
    const id = lookup(ALIASES[raw] ?? raw) ?? lookup(raw);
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
  let edgesMoved = 0;
  let created = 0;
  let filled = 0;
  const seen = new Set<string>();
  for (const e of all) {
    const [from, to] = [resolve(e.from), resolve(e.to)];
    if (from === undefined || to === undefined || from === to) continue;
    const key = `${from}-${to}`;
    const c = byPair.get(key);
    if (c) {
      if (!seen.has(key) && c.sourceId !== null && wikimon.includes(c.sourceId)) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { sourceId: own.id, basis: BASIS } });
        confirmed++;
      }
      if (!seen.has(key) && c.evolution.sourceId !== null && wikimon.includes(c.evolution.sourceId)) {
        await prisma.evolution.update({ where: { id: c.evolution.id }, data: { sourceId: own.id } });
        edgesMoved++;
      }
      if (e.req && !c.requirements) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: e.req, requirementsSourceId: own.id, requirementsBasis: NAME } });
        c.requirements = e.req;
        filled++;
      }
    } else if (!seen.has(key)) {
      const evolution =
        (await prisma.evolution.findFirst({ where: { fromId: from, toId: to, kind: "normal" }, select: { id: true } })) ??
        (await prisma.evolution.create({ data: { fromId: from, toId: to, kind: "normal", status: "official", sourceId: own.id, imported: true }, select: { id: true } }));
      const ctx = await prisma.evolutionContext.create({
        data: { evolutionId: evolution.id, mediaId: media.id, status: "media", sourceId: own.id, basis: NAME, requirements: e.req, requirementsSourceId: e.req ? own.id : null, requirementsBasis: e.req ? NAME : null },
        select: { id: true, sourceId: true, requirements: true },
      });
      byPair.set(key, { ...ctx, evolution: { id: evolution.id, fromId: from, toId: to, sourceId: own.id } });
      created++;
      if (e.req) filled++;
      console.log(`  Nova: ${nameById.get(from)} > ${nameById.get(to)}`);
    }
    seen.add(key);
  }

  console.log(`Survive: ${all.length} ligações lidas; ${confirmed} evoluções e ${edgesMoved} ligações da árvore confirmadas na planilha e no Wikimon.`);
  console.log(`  ${created} evoluções novas; ${filled} requisitos da planilha.`);
  if (unresolved.size) console.log(`  Sem correspondência: ${[...unresolved].join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
