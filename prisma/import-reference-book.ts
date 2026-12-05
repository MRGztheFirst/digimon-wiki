import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createPrisma } from "./client";
import { PAGES_FILE, wikimonTitle, type PageCache } from "./fetch-wikimon";

type Entry = { id: string; name: string; level: string; attribute: string; type?: string };

const DATA_FILE = path.join(__dirname, "seed-data", "reference-book.json");
const NEW_FILE = path.join(__dirname, "seed-data", "reference-book-new.json");
const FIELD = "classification";
const ART_DIR = path.join(__dirname, "..", "public", "art");
const ART_CREDIT = "Arte oficial © Bandai — via Digimon Reference Book";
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
const W_TYPE: Record<string, string> = {
  Mutation: "Mutant",
  "Ancient Mutation": "Ancient Mutant",
  Insect: "Insectoid",
  "God Man": "Deity",
  "Demon Man": "Wizard",
  Plant: "Vegetation",
  "Insectivorous Plant": "Carnivorous Vegetation",
  Fairy: "Pixie",
  "Ancient Fairy": "Ancient Pixie",
  "Demon Beast": "Dark Beast",
  "Demon Lord": "Evil King",
  "Species Unknown": "Unidentified",
  Oni: "Demon",
  "Demon Dragon": "Dark Dragon",
  "Fallen Angel": "Dark Angel",
  Archangel: "High Angel",
  Ophan: "Super Angel",
  "Marine Beast": "Sea Beast",
  "Aquatic Mammal": "Sea Animal",
  "Small Dragon": "Mini Dragon",
  "Small Devil": "Little Devil",
  "Bewitching Beast": "Mysterious Beast",
  "Light Dragon": "Shining Dragon",
  Flame: "Fire",
  Ankylosaur: "Armored Dragon",
  "Rare Beast": "Rare Animal",
  "Space Alien": "Alien",
  Invade: "Invader",
  Chick: "Baby Bird",
  Braun: "CRT",
};

const norm =(s: string | null | undefined) =>
  (s ?? "").normalize("NFKD").toLowerCase().replace(/\(x[- ]antibody\)|x[- ]antibody|x抗体/g, "x").replace(/\bversion\b/g, "ver").replace(/[^a-z0-9]/g, "");
const ALIAS: Record<string, string> = {
  Hackmon: "huckmon",
  "Ragna Lordmon": "ragnaloardmon",
  "Great King Sukamon": "greatkingscumon",
  "Whamon Perfect": "whamon",
  Whamon: "whamon_2",
  "Deathmon (Black)": "deathmon-black",
  Cyberdramon: "cyberdramon",
  "Cyberdramon (2010 Anime Version)": "cyberdramon-xwars",
  Gargomon: "gargomon",
  "Rapidmon Armor": "rapidmon_gold",
  "Rook Chessmon (Black)": "rookchessmon",
  "Rook Chessmon (White)": "rookchessmon",
  "Yo!Yo!mon": "yoxtuyoxtumon",
  "Ofanimon (Falldown Mode (X-Antibody))": "ofanimonfdm_x",
  MetalGreymon: "metalgreymon-v",
  Scorpiomon: "scorpiomon",
  Yatagaramon: "yatagaramon_axcel",
};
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

type NewEntry = Entry & { nameJp: string; moves: [string, string | null][]; profileEn: string; profileJp: string; drbYear?: number };

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function addNew(prisma: ReturnType<typeof createPrisma>, refbook: number) {
  const list = JSON.parse(await readFile(NEW_FILE, "utf8")) as NewEntry[];
  const added: string[] = [];
  for (const e of list) {
    if (await prisma.digimon.findFirst({ where: { OR: [{ slug: slugify(e.name) }, { name: e.name }, { nameJp: e.nameJp }] }, select: { id: true } })) continue;
    const [stage, attribute, last] = await Promise.all([
      LEVEL[e.level] ? prisma.stage.findUnique({ where: { slug: LEVEL[e.level] }, select: { id: true } }) : null,
      ATTR[e.attribute] ? prisma.attribute.findUnique({ where: { slug: ATTR[e.attribute] }, select: { id: true } }) : null,
      prisma.digimon.findFirst({ orderBy: { number: "desc" }, select: { number: true } }),
    ]);
    const type = !e.type
      ? null
      : ((await prisma.digimonType.findFirst({ where: { OR: [{ name: e.type }, { slug: slugify(e.type) }] }, select: { id: true } })) ??
        (await prisma.digimonType.create({ data: { slug: slugify(e.type), name: e.type }, select: { id: true } })));
    const url = detailUrl(e.id);
    await prisma.digimon.create({
      data: {
        number: (last?.number ?? 0) + 1,
        slug: slugify(e.name),
        name: e.name,
        nameJp: e.nameJp,
        profileEn: e.profileEn,
        profileJp: e.profileJp,
        drbYear: e.drbYear ?? null,
        reviewStatus: "review",
        stageId: stage?.id,
        attributeId: attribute?.id,
        types: { create: type ? [{ typeId: type.id }] : [] },
        attacks: { create: e.moves.map(([name], order) => ({ name, status: "official", sourceId: refbook, order })) },
        citations: { create: [{ sourceId: refbook, field: "profile", url }, { sourceId: refbook, field: FIELD, url }] },
      },
    });
    added.push(e.name);
  }
  if (added.length) console.log(`Novos do Reference Book: ${added.join(", ")}.`);
  await addArt(prisma, list);
}

async function addArt(prisma: ReturnType<typeof createPrisma>, list: NewEntry[]) {
  await mkdir(path.join(ART_DIR, "s"), { recursive: true });
  const done: string[] = [];
  for (const e of list) {
    const d = await prisma.digimon.findFirst({ where: { slug: slugify(e.name) }, select: { id: true, slug: true, imageUrl: true } });
    if (!d || d.imageUrl) continue;
    const res = await fetch(`https://digimon.net/cimages/digimon/${encodeURIComponent(e.id)}.jpg`);
    if (!res.ok) continue;
    const src = Buffer.from(await res.arrayBuffer());
    const img = (size: number) => sharp(src).flatten({ background: "#ffffff" }).resize(size, size, { fit: "inside", withoutEnlargement: true }).avif({ quality: 55, effort: 4 }).toBuffer();
    await writeFile(path.join(ART_DIR, `${d.slug}.avif`), await img(800));
    await writeFile(path.join(ART_DIR, "s", `${d.slug}.avif`), await img(240));
    await prisma.digimon.update({ where: { id: d.id }, data: { imageUrl: `/art/${d.slug}.avif`, imageCredit: ART_CREDIT } });
    done.push(e.name);
  }
  if (done.length) console.log(`Arte oficial do Reference Book: ${done.join(", ")}.`);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const htmlText = (s: string) =>
  s
    .replace(/\r/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
      e[0] === "#" ? String.fromCodePoint(parseInt(e.slice(e[1] === "x" ? 2 : 1), e[1] === "x" ? 16 : 10)) : ENTITIES[e] ?? m,
    )
    .trim();

async function readDetail(lang: "reference_en" | "reference", id: string) {
  const res = await fetch(`https://digimon.net/${lang}/detail.php?directory_name=${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
  const html = await res.text();
  const body = html.slice(html.indexOf("p-refDetail__content"));
  const name = body.match(/c-titleSet__main[^>]*>([\s\S]*?)<\/h3>/)?.[1];
  if (!name) throw new Error(`${id}: página sem ficha`);
  const info = new Map([...body.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)].map((m) => [htmlText(m[1]), m[2]]));
  const movesHtml = [...info].find(([k]) => /Special Move|必殺技/.test(k))?.[1] ?? "";
  return {
    name: htmlText(name),
    info: new Map([...info].map(([k, v]) => [k, htmlText(v)])),
    moves: htmlText(movesHtml).split(/\n|・/).map((m) => m.trim()).filter(Boolean),
    profile: htmlText(body.match(/-txtProfile">([\s\S]*?)<\/p>/)?.[1] ?? ""),
  };
}

async function fetchNew(ids: string[]) {
  const list = JSON.parse(await readFile(NEW_FILE, "utf8")) as NewEntry[];
  const types = new Map((JSON.parse(await readFile(DATA_FILE, "utf8")) as Entry[]).map((e) => [e.id, e.type]));
  for (const id of ids) {
    if (list.some((e) => e.id === id)) continue;
    const en = await readDetail("reference_en", id);
    const jp = await readDetail("reference", id);
    list.push({
      id,
      name: en.name,
      nameJp: jp.name,
      level: (en.info.get("Level") ?? "").replace(/\s+/g, ""),
      type: en.info.get("Type") || types.get(id),
      attribute: en.info.get("Attribute") ?? "",
      moves: en.moves.map((m, i) => [m, en.moves.length === jp.moves.length ? jp.moves[i] : null]),
      profileEn: en.profile,
      profileJp: jp.profile,
    });
    await new Promise((r) => setTimeout(r, 300));
  }
  await writeFile(NEW_FILE, `${JSON.stringify(list, null, 2)}\n`);
  console.log(`Fichas oficiais lidas: ${ids.length}. Total em ${path.basename(NEW_FILE)}: ${list.length}.`);
}

async function main() {
  const add = process.argv.find((a) => a.startsWith("--add="))?.slice(6);
  if (add) await fetchNew(add.split(",").filter(Boolean));
  const prisma = createPrisma();
  try {
    const entries = (JSON.parse(await readFile(DATA_FILE, "utf8")) as Entry[]).map((e) => ({ ...e, stage: LEVEL[e.level] ?? null, attr: ATTR[e.attribute] }));
    const pages = JSON.parse(await readFile(PAGES_FILE, "utf8")) as PageCache;
    const refbook = await prisma.source.findFirst({ where: { kind: "reference-book" }, select: { id: true } });
    if (!refbook) throw new Error('Fonte "Reference Book" não encontrada. Rode "npm run db:seed" antes.');
    if (!DRY) await addNew(prisma, refbook.id);
    const [stages, attrs, digimon] = await Promise.all([
      prisma.stage.findMany({ select: { id: true, slug: true } }),
      prisma.attribute.findMany({ select: { id: true, slug: true } }),
      prisma.digimon.findMany({ select: { id: true, name: true, otherNames: true, romaji: true, slug: true, stageId: true, attributeId: true, reviewStatus: true, types: { select: { type: { select: { id: true, name: true } } } } } }),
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

    const counts = { same: 0, fixed: 0, divergent: 0, noWikimon: 0, unmatched: 0, typeSame: 0, typeFixed: 0, typeDivergent: 0 };
    const typeFixed: string[] = [];
    const fixed: string[] = [];
    const divergent: string[] = [];
    const compiled = new Set<number>();
    const pairs = digimon.map((d) => {
      const keys = [d.name, ...(d.otherNames ?? "").split(","), d.romaji, d.slug].map(norm).filter(Boolean);
      const dbStage = d.stageId ? stageSlug.get(d.stageId) ?? null : null;
      const alias = ALIAS[d.name] ? entries.filter((e) => e.id === ALIAS[d.name]) : [];
      const named = [...new Set(keys.flatMap((k) => byName.get(k) ?? []))];
      const tiers = [
        byName.get(norm(d.name)) ?? [],
        named,
        entries.filter((e) => keys.includes(norm(e.id))),
        keys.flatMap((k) => byId.get(k) ?? []),
      ].map((t) => [...new Set(t)].filter((c) => c.stage === dbStage));
      let cands = alias.length ? alias : tiers.find((t) => t.length) ?? named;
      if (cands.length > 1) {
        const exact = cands.filter((c) => norm(c.name) === norm(d.name));
        if (exact.length === 1) cands = exact;
      }
      const r = cands.length === 1 ? cands[0] : null;
      const score = !r ? 0 : alias.length ? 10 : tiers.filter((t) => t.includes(r)).length;
      return { d, r, score };
    });
    const paired = new Set<string>();
    const lonely: string[] = [];
    const best = new Map<string, number[]>();
    for (const p of pairs) if (p.r) best.set(p.r.id, [...(best.get(p.r.id) ?? []), p.score]);
    for (const { d, r, score } of pairs) {
      const rivals = r ? best.get(r.id) ?? [] : [];
      if (!r || (score < 10 && (Math.max(...rivals) > score || rivals.filter((s) => s === score).length > 1))) {
        counts.unmatched++;
        lonely.push(d.name);
        continue;
      }
      paired.add(r.id);
      const dbStage = d.stageId ? stageSlug.get(d.stageId) ?? null : null;
      const dbAttr = d.attributeId ? attrSlug.get(d.attributeId) ?? null : null;
      const title = wikimonTitle(pages, d.name);
      const fields = title ? infobox(pages.pages[title] ?? "") : null;
      const wStages = fields ? numbered(fields, "l").map((l) => W_STAGE[l]) : [];
      const wAttrs = fields ? numbered(fields, "a").map((a) => W_ATTR[a]) : [];
      const wTypes = fields ? numbered(fields, "t").map((t) => norm(W_TYPE[t] ?? t)) : [];
      if (!fields) {
        counts.noWikimon++;
        continue;
      }
      const wikimonAgrees = (!r.stage || wStages.includes(r.stage)) && (!r.attr || wAttrs.includes(r.attr));
      if (!wikimonAgrees) {
        counts.divergent++;
        divergent.push(`${d.name} (oficial ${r.level}/${r.attribute})`);
        continue;
      }
      const data: { stageId?: number; attributeId?: number; reviewStatus?: string } = {};
      if (r.stage && dbStage !== r.stage) data.stageId = stageId.get(r.stage);
      if (r.attr && dbAttr !== r.attr) data.attributeId = attrId.get(r.attr);
      if (data.stageId || data.attributeId) {
        counts.fixed++;
        fixed.push(`${d.name}: ${dbStage ?? "-"}/${dbAttr ?? "-"} → ${r.stage ?? dbStage}/${r.attr ?? dbAttr}`);
      } else counts.same++;
      const dbTypes = d.types.map((l) => l.type);
      const official = r.type && wTypes.includes(norm(r.type)) ? r.type : null;
      const dropTypes = official ? dbTypes.filter((t) => !wTypes.includes(norm(t.name))) : [];
      const addType = official && !dbTypes.some((t) => norm(t.name) === norm(official));
      if (r.type && wTypes.length && !official) counts.typeDivergent++;
      else if (addType || dropTypes.length) {
        counts.typeFixed++;
        typeFixed.push(`${d.name}: ${dbTypes.map((t) => t.name).join("/") || "-"} → ${official}`);
      } else if (official) counts.typeSame++;
      if (d.reviewStatus === "review") data.reviewStatus = "compiled";
      compiled.add(d.id);
      if (DRY) continue;
      if (Object.keys(data).length) await prisma.digimon.update({ where: { id: d.id }, data });
      if (dropTypes.length) await prisma.digimonTypeLink.deleteMany({ where: { digimonId: d.id, typeId: { in: dropTypes.map((t) => t.id) } } });
      if (official && addType) {
        const type =
          (await prisma.digimonType.findFirst({ where: { OR: [{ name: official }, { slug: slugify(official) }] }, select: { id: true } })) ??
          (await prisma.digimonType.create({ data: { slug: slugify(official), name: official }, select: { id: true } }));
        await prisma.digimonTypeLink.create({ data: { digimonId: d.id, typeId: type.id } });
      }
      await prisma.citation.deleteMany({ where: { digimonId: d.id, sourceId: refbook.id, field: FIELD } });
      await prisma.citation.create({ data: { digimonId: d.id, sourceId: refbook.id, field: FIELD, url: detailUrl(r.id) } });
    }
    const stale = digimon.filter((d) => d.reviewStatus === "compiled" && !compiled.has(d.id)).map((d) => d.id);
    if (stale.length && !DRY) {
      await prisma.digimon.updateMany({ where: { id: { in: stale } }, data: { reviewStatus: "review" } });
      await prisma.citation.deleteMany({ where: { digimonId: { in: stale }, sourceId: refbook.id, field: FIELD } });
    }
    if (!DRY) await prisma.digimonType.deleteMany({ where: { name: { in: Object.keys(W_TYPE) }, description: null, digimon: { none: {} } } });
    if (stale.length) console.log(`Voltaram para revisão (sem par confiável): ${stale.length}.`);

    console.log(`Reference Book × Wikimon: ${counts.same} já batiam, ${counts.fixed} corrigidos para o oficial, ${counts.divergent} divergentes, ${counts.noWikimon} sem página no Wikimon, ${counts.unmatched} sem par no Reference Book.`);
    console.log(`Tipo oficial × Wikimon: ${counts.typeSame} já batiam, ${counts.typeFixed} corrigidos para o oficial, ${counts.typeDivergent} divergentes.`);
    if (typeFixed.length) console.log(`Tipos corrigidos:\n  ${typeFixed.slice(0, 40).join("\n  ")}${typeFixed.length > 40 ? `\n  … e mais ${typeFixed.length - 40}` : ""}`);
    const orphans = entries.filter((e) => !paired.has(e.id));
    console.log(`Do Reference Book sem par no banco: ${orphans.length}.`);
    if (DRY) console.log(JSON.stringify({ orphans: orphans.map((e) => `${e.id}|${e.name}|${e.level}|${e.attribute}`), lonely }));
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
