import { readFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { PAGES_FILE, wikimonTitle, type PageCache } from "./fetch-wikimon";

type Entry = { id: string; name: string; level: string; attribute: string };

const DATA_FILE = path.join(__dirname, "seed-data", "reference-book.json");
const FIELD = "classification";
const DRY = process.argv.includes("--dry");

const LEVEL: Record<string, string> = {
  "In-TrainingⅠ": "em-treinamento-1",
  "In-TrainingⅡ": "em-treinamento-2",
  Rookie: "novato",
  Champion: "campeao",
  Ultimate: "perfeito",
  Mega: "mega",
  Armor: "armor",
  Hybrid: "hibrido",
};
const ATTR: Record<string, string> = { Vaccine: "vaccine", Data: "data", Virus: "virus", Free: "free", Variable: "variable", Unknown: "unknown", "NO DATA": "no-data" };
const W_STAGE: Record<string, string> = { "Baby I": "em-treinamento-1", "Baby II": "em-treinamento-2", Child: "novato", Adult: "campeao", Perfect: "perfeito", Ultimate: "mega", Armor: "armor", Hybrid: "hibrido" };
const W_ATTR: Record<string, string> = { Vaccine: "vaccine", Data: "data", Virus: "virus", Free: "free", Variable: "variable", Unknown: "unknown", "No Data": "no-data", None: "no-data" };

const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFKD").toLowerCase().replace(/\(x antibody\)|x antibody|x抗体/g, "x").replace(/[^a-z0-9]/g, "");
const detailUrl = (id: string) => `https://digimon.net/reference_en/detail.php?directory_name=${encodeURIComponent(id)}`;

function infobox(text: string) {
  const start = text.indexOf("{{S2");
  if (start < 0) return null;
  const end = text.indexOf("\n}}", start);
  const body = text.slice(start, end < 0 ? undefined : end);
  const fields: Record<string, string> = {};
  for (const m of body.matchAll(/\n\|([a-z0-9]+)=([^\n]*)/g)) if (!(m[1] in fields)) fields[m[1]] = m[2];
  return fields;
}

const clean = (v: string | undefined) =>
  v
    ?.replace(/<!--[\s\S]*?-->|<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|\{\{[^{}]*\}\}/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/'{2,}/g, "")
    .split(/<br\s*\/?>/i)[0]
    .trim() || undefined;

const numbered = (fields: Record<string, string>, prefix: string) =>
  Object.keys(fields)
    .filter((k) => new RegExp(`^${prefix}\\d+$`).test(k))
    .map((k) => clean(fields[k]))
    .filter((v): v is string => !!v);

async function main() {
  const prisma = createPrisma();
  try {
    const entries = (JSON.parse(await readFile(DATA_FILE, "utf8")) as Entry[]).map((e) => ({ ...e, stage: LEVEL[e.level] ?? null, attr: ATTR[e.attribute] }));
    const pages = JSON.parse(await readFile(PAGES_FILE, "utf8")) as PageCache;
    const refbook = await prisma.source.findFirst({ where: { kind: "reference-book" }, select: { id: true } });
    if (!refbook) throw new Error('Fonte "Reference Book" não encontrada. Rode "npm run db:seed" antes.');
    const [stages, attrs, digimon] = await Promise.all([
      prisma.stage.findMany({ select: { id: true, slug: true } }),
      prisma.attribute.findMany({ select: { id: true, slug: true } }),
      prisma.digimon.findMany({ select: { id: true, name: true, otherNames: true, romaji: true, slug: true, stageId: true, attributeId: true, reviewStatus: true } }),
    ]);
    const stageSlug = new Map(stages.map((s) => [s.id, s.slug]));
    const stageId = new Map(stages.map((s) => [s.slug, s.id]));
    const attrSlug = new Map(attrs.map((a) => [a.id, a.slug]));
    const attrId = new Map(attrs.map((a) => [a.slug, a.id]));

    const byName = new Map<string, typeof entries>();
    const byId = new Map<string, typeof entries>();
    const add = (m: Map<string, typeof entries>, k: string, e: (typeof entries)[number]) => k && m.set(k, [...(m.get(k) ?? []), e]);
    for (const e of entries) {
      add(byName, norm(e.name), e);
      add(byId, norm(e.id.replace(/[-_](\d+|first|web|2006|xwars)$/, "")), e);
    }

    const counts = { same: 0, fixed: 0, divergent: 0, unmatched: 0 };
    const fixed: string[] = [];
    const divergent: string[] = [];
    for (const d of digimon) {
      const keys = [d.name, ...(d.otherNames ?? "").split(","), d.romaji, d.slug].map(norm).filter(Boolean);
      const dbStage = d.stageId ? stageSlug.get(d.stageId) ?? null : null;
      const dbAttr = d.attributeId ? attrSlug.get(d.attributeId) ?? null : null;
      let cands = [...new Set(keys.flatMap((k) => byName.get(k) ?? []))];
      if (!cands.length) cands = [...new Set(keys.flatMap((k) => byId.get(k) ?? []))].filter((c) => c.stage === dbStage);
      if (cands.length > 1) {
        const same = cands.filter((c) => c.stage === dbStage);
        if (same.length) cands = same;
      }
      if (cands.length > 1) {
        const exact = cands.filter((c) => norm(c.name) === norm(d.name));
        if (exact.length === 1) cands = exact;
      }
      if (cands.length !== 1) {
        counts.unmatched++;
        continue;
      }
      const r = cands[0];
      const title = wikimonTitle(pages, d.name);
      const fields = title ? infobox(pages.pages[title] ?? "") : null;
      const wStages = fields ? numbered(fields, "l").map((l) => W_STAGE[l]) : [];
      const wAttrs = fields ? numbered(fields, "a").map((a) => W_ATTR[a]) : [];
      const wikimonAgrees = (!r.stage || wStages.includes(r.stage)) && wAttrs.includes(r.attr);
      if (!wikimonAgrees) {
        counts.divergent++;
        divergent.push(`${d.name} (oficial ${r.level}/${r.attribute})`);
        continue;
      }
      const data: { stageId?: number; attributeId?: number; reviewStatus?: string } = {};
      if (r.stage && dbStage !== r.stage) data.stageId = stageId.get(r.stage);
      if (dbAttr !== r.attr) data.attributeId = attrId.get(r.attr);
      if (data.stageId || data.attributeId) {
        counts.fixed++;
        fixed.push(`${d.name}: ${dbStage ?? "-"}/${dbAttr ?? "-"} → ${r.stage ?? dbStage}/${r.attr}`);
      } else counts.same++;
      if (d.reviewStatus === "review") data.reviewStatus = "compiled";
      if (DRY) continue;
      if (Object.keys(data).length) await prisma.digimon.update({ where: { id: d.id }, data });
      await prisma.citation.deleteMany({ where: { digimonId: d.id, sourceId: refbook.id, field: FIELD } });
      await prisma.citation.create({ data: { digimonId: d.id, sourceId: refbook.id, field: FIELD, url: detailUrl(r.id) } });
    }

    console.log(`Reference Book × Wikimon: ${counts.same} já batiam, ${counts.fixed} corrigidos para o oficial, ${counts.divergent} divergentes, ${counts.unmatched} sem par no Reference Book.`);
    if (fixed.length) console.log(`Corrigidos:\n  ${fixed.join("\n  ")}`);
    if (divergent.length) console.log(`Divergentes (continuam em revisão): ${divergent.join(", ")}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
