import { readFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { digimonLookup } from "./import-tamerdex";

const prisma = createPrisma();

const FILE = path.join(__dirname, ".cache", "next-order", "guide.txt");
const MEDIA = "digimon-world-next-order";
const BASIS = "Tamerdex · um guia de jogador";
const GUIDE = "um guia de jogador";
const COLUMNS = ["HP", "MP", "STR", "STA", "WIS", "SPD", "Weight", "Care mistakes", "Bond", "Discipline", "Victories", "via", "Key points"];
const ALIASES: Record<string, string> = {
  "Meicrackmon VM": "Meicrackmon (Vicious Mode)",
  "Omnimon Zwart D": "Omegamon Zwart Defeat",
};
const MISTAKES: Record<string, string> = {
  Numemon: "STR > WIS · no other evolution met",
  Geremon: "WIS > STR · no other evolution met",
  Sukamon: "Poop gauge full",
  PlatinumSukamon: "Poop gauge full",
};

const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
const canon = (req: string) =>
  req
    .split(" · ")
    .map((p) => (p.startsWith("via ") ? `via ${norm(p.slice(4))}` : p.replace(/\s+/g, " ").trim()))
    .join("|");

function requirement(cells: string[]) {
  const parts: string[] = [];
  let complete = true;
  COLUMNS.forEach((label, i) => {
    const v = (cells[i] ?? "").trim();
    if (!v) {
      complete = false;
      return;
    }
    if (v === "-") return;
    if (label === "via") parts.push(`via ${v}`);
    else if (label === "Key points") parts.push(`Key points ${v}`);
    else if (v.startsWith("≤")) parts.push(`${label} ≤ ${v.slice(1).trim()}`);
    else if (label === "Care mistakes" && v === "0") parts.push(`${label} ≤ 0`);
    else parts.push(`${label} ≥ ${v}`);
  });
  return { req: parts.length ? parts.join(" · ") : null, complete };
}

async function main() {
  const lines = (await readFile(FILE, "utf8")).split(/\r?\n/);
  const rows: { from: string; to: string; req: string | null; complete: boolean }[] = [];
  const mistakes: string[] = [];
  const dna: [string, string, string][] = [];
  let section = "";
  let last = "";
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split("\t");
    if (lines[i].startsWith("Mistake Evolutions")) section = "mistake";
    else if (lines[i].startsWith("DNA Digivolutions")) section = "dna";
    else if (section === "mistake" && cols.length === 2 && MISTAKES[cols[0].trim()]) mistakes.push(cols[0].trim());
    else if (section === "dna" && cols.length >= 2 && cols[0] !== "Partner 1") {
      last = cols[2]?.trim() || last;
      dna.push([cols[0].trim(), cols[1].trim(), last]);
    } else if (cols[0] === "Name" && cols.length === 14) {
      const from = lines[i - 1].split("\t").pop()!.trim();
      for (let j = i + 1; j < lines.length; j++) {
        const r = lines[j].split("\t");
        if (r.length < 14) break;
        rows.push({ from, to: r[0].replace(/\*$/, "").trim(), ...requirement(r.slice(1)) });
      }
    }
  }

  const { lookup, nameById } = await digimonLookup(prisma);
  const unresolved = new Set<string>();
  const resolve = (raw: string) => {
    const id = lookup(ALIASES[raw] ?? raw) ?? lookup(raw);
    if (id === undefined) unresolved.add(raw);
    return id;
  };

  const media = await prisma.media.findUniqueOrThrow({ where: { slug: MEDIA }, select: { id: true } });
  const contexts = await prisma.evolutionContext.findMany({
    where: { mediaId: media.id },
    select: { id: true, requirements: true, requirementsSourceId: true, requirementsBasis: true, evolution: { select: { fromId: true, toId: true, kind: true } } },
  });
  const tamerdex = await prisma.source.findFirstOrThrow({ where: { title: "Tamerdex" }, select: { id: true } });
  const own = await prisma.source.findFirstOrThrow({ where: { kind: "own" }, select: { id: true } });
  const fromTamerdex = (c: { requirementsSourceId: number | null; requirementsBasis: string | null }) =>
    c.requirementsSourceId === tamerdex.id || (c.requirementsSourceId === own.id && c.requirementsBasis === "Tamerdex");

  let crossed = 0;
  let filled = 0;
  const conflicts: string[] = [];
  const missing: string[] = [];
  const byTarget = new Map<number, { req: string; complete: boolean }>();
  const byPair = new Map<string, { req: string; complete: boolean }>();
  const versions = new Map<number, Set<string>>();
  let split = 0;
  for (const row of rows) {
    const to = resolve(row.to);
    const from = resolve(row.from);
    if (to === undefined || !row.req) continue;
    if (!byTarget.get(to)?.complete) byTarget.set(to, { req: row.req, complete: row.complete });
    if (row.complete) versions.set(to, new Set([...(versions.get(to) ?? []), canon(row.req)]));
    if (from !== undefined) byPair.set(`${from}-${to}`, { req: row.req, complete: row.complete });
    if (from !== undefined && !contexts.some((c) => c.evolution.fromId === from && c.evolution.toId === to)) missing.push(`${row.from} > ${row.to}`);
  }
  for (const [to, target] of byTarget) {
    for (const c of contexts.filter((x) => x.evolution.toId === to && x.evolution.kind === "normal")) {
      const row = byPair.get(`${c.evolution.fromId}-${to}`) ?? target;
      if (!c.requirements) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: row.req, requirementsSourceId: own.id, requirementsBasis: GUIDE } });
        filled++;
      } else if (fromTamerdex(c) && canon(c.requirements) === canon(row.req)) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirementsSourceId: own.id, requirementsBasis: BASIS } });
        crossed++;
      } else if (fromTamerdex(c) && row !== target && row.complete && (versions.get(to)?.size ?? 0) > 1 && versions.get(to)!.has(canon(c.requirements))) {
        await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: row.req, requirementsSourceId: own.id, requirementsBasis: GUIDE } });
        split++;
      } else if (fromTamerdex(c) && row.complete) conflicts.push(`${nameById.get(to)}: Tamerdex "${c.requirements}" × guia "${row.req}"`);
    }
  }

  for (const name of mistakes) {
    const to = resolve(name);
    if (to === undefined) continue;
    for (const c of contexts.filter((x) => x.evolution.toId === to && !x.requirements)) {
      await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: MISTAKES[name], requirementsSourceId: own.id, requirementsBasis: GUIDE } });
      filled++;
    }
  }

  const pairs = new Map<number, Map<number, Set<number>>>();
  for (const [a, b, result] of dna) {
    const [ia, ib, ir] = [resolve(a), resolve(b), resolve(result)];
    if (ia === undefined || ib === undefined || ir === undefined) continue;
    const byFrom = pairs.get(ir) ?? new Map<number, Set<number>>();
    byFrom.set(ia, new Set([...(byFrom.get(ia) ?? []), ib]));
    byFrom.set(ib, new Set([...(byFrom.get(ib) ?? []), ia]));
    pairs.set(ir, byFrom);
  }
  for (const c of contexts) {
    const partners = pairs.get(c.evolution.toId)?.get(c.evolution.fromId);
    if (!partners || c.requirements) continue;
    const req = `Jogress: ${nameById.get(c.evolution.fromId)} + ${[...partners].map((p) => nameById.get(p)).join(" / ")}`;
    await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: req, requirementsSourceId: own.id, requirementsBasis: GUIDE } });
    filled++;
  }

  console.log(`Next Order: ${rows.length} linhas lidas no guia; ${crossed} requisitos iguais no Tamerdex e no guia passaram para a fonte própria.`);
  console.log(`  ${filled} requisitos novos do guia (inclui evoluções por erro e Jogress); ${split} corrigidos em Digimon com duas versões no jogo.`);
  if (conflicts.length) console.log(`  Diferenças (${conflicts.length}), mantido o Tamerdex:\n    ${conflicts.slice(0, 15).join("\n    ")}`);
  if (missing.length) console.log(`  Evoluções do guia que não estão no banco (${missing.length}): ${missing.join(", ")}`);
  if (unresolved.size) console.log(`  Sem correspondência: ${[...unresolved].join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
