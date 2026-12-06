import { readFile, writeFile } from "node:fs/promises";
import { createPrisma } from "./client";
import { PAGES_FILE, W_TYPE, api, evolutionTargets, wikimonTitle, type PageCache } from "./fetch-wikimon";
import { ATTRS, STAGES, clean, infobox, norm, numbered, slugify } from "./import-wikimon-info";
import { NO_OFFICIAL_ART } from "./seed-data/art-review";

const BATCH = 20;
const PAUSE = 800;
const NOT_TYPES = new Set(["None", "No Data"]);
const NOT_DIGIMON = new Set([
  "Chibick Sword",
  "Giant Slayer",
  "Ohakadamon",
  "Pickmons Slingshot",
  "Rare Star Sword",
  "Star Axe",
  "Yggdrasill Core",
]);
const MEDAROT = /(featured|debuted) in \{\{w\|Medarot\}\}|\bA mysterious Medarot\b|\bof a Medarot\b/;
const notDigimon = (title: string, text: string) => NOT_DIGIMON.has(title) || MEDAROT.test(text) || NO_OFFICIAL_ART.has(slugify(title));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pageUrl = (title: string) => `https://wikimon.net/${encodeURIComponent(title.replace(/ /g, "_"))}`;

async function main() {
  const prisma = createPrisma();
  try {
    const cache = JSON.parse(await readFile(PAGES_FILE, "utf8")) as PageCache;
    const wikimon = await prisma.source.findFirst({ where: { kind: "wikimon", title: "Wikimon" } });
    if (!wikimon) throw new Error('Fonte "Wikimon" não encontrada. Rode "npm run db:seed" antes.');

    const all = await prisma.digimon.findMany({ select: { name: true, slug: true } });
    const taken = new Set<string>();
    const sources: string[] = [];
    for (const d of all) {
      taken.add(norm(d.name));
      const title = wikimonTitle(cache, d.name);
      if (!title) continue;
      taken.add(norm(title));
      sources.push(title);
    }
    const slugs = new Set(all.map((d) => d.slug));

    const todo = new Set<string>();
    for (const title of sources) {
      for (const t of evolutionTargets(cache.pages[title] ?? "")) {
        const to = cache.redirects?.[t] ?? t;
        if (!taken.has(norm(to)) && !taken.has(norm(t))) todo.add(to);
      }
    }

    const list = [...todo];
    const found: { title: string; text: string }[] = [];
    for (let i = 0; i < list.length; i += BATCH) {
      const asked = list.slice(i, i + BATCH);
      const json = await api({ action: "query", prop: "revisions|categories", rvprop: "content", rvslots: "main", cllimit: "max", redirects: "1", titles: asked.join("|") });
      for (const p of json.query?.pages ?? []) {
        const text = p.revisions?.[0]?.slots?.main?.content;
        const cats = (p.categories ?? []).map((c: { title: string }) => c.title.replace(/^Category:/, ""));
        if (typeof text === "string" && cats.includes("Digimon") && text.includes("{{S2") && !notDigimon(p.title, text)) found.push({ title: p.title, text });
      }
      await wait(PAUSE);
    }

    const [stages, attrs, last] = await Promise.all([
      prisma.stage.findMany({ select: { id: true, slug: true } }),
      prisma.attribute.findMany({ select: { id: true, slug: true } }),
      prisma.digimon.findFirst({ orderBy: { number: "desc" }, select: { number: true } }),
    ]);
    const stageId = new Map(stages.map((s) => [s.slug, s.id]));
    const attrId = new Map(attrs.map((a) => [a.slug, a.id]));
    let number = last?.number ?? 0;
    const added: string[] = [];
    for (const { title, text } of found.sort((a, b) => a.title.localeCompare(b.title))) {
      const slug = slugify(title);
      if (slugs.has(slug) || taken.has(norm(title))) continue;
      const fields = infobox(text) ?? {};
      const stage = numbered(fields, "l").map((l) => stageId.get(STAGES[l] ?? "")).find(Boolean);
      const attribute = numbered(fields, "a").map((a) => attrId.get(ATTRS[a] ?? "")).find(Boolean);
      const typeIds: number[] = [];
      for (const raw of numbered(fields, "t").filter((t) => !NOT_TYPES.has(t))) {
        const name = W_TYPE[raw] ?? raw;
        const type =
          (await prisma.digimonType.findFirst({ where: { OR: [{ name }, { slug: slugify(name) }] }, select: { id: true } })) ??
          (await prisma.digimonType.create({ data: { slug: slugify(name), name }, select: { id: true } }));
        if (!typeIds.includes(type.id)) typeIds.push(type.id);
      }
      await prisma.digimon.create({
        data: {
          number: ++number,
          slug,
          name: title,
          nameJp: clean(fields.kan) ?? null,
          reviewStatus: "review",
          stageId: stage,
          attributeId: attribute,
          types: { create: typeIds.map((typeId) => ({ typeId })) },
          citations: { create: [{ sourceId: wikimon.id, field: "classification", url: pageUrl(title) }] },
        },
      });
      slugs.add(slug);
      taken.add(norm(title));
      cache.titles[title] = title;
      cache.pages[title] = text;
      added.push(title);
    }
    await writeFile(PAGES_FILE, JSON.stringify(cache));
    console.log(`Citados nas evoluções do Wikimon: ${list.length}. Digimon novos cadastrados: ${added.length}.`);
    if (added.length) console.log(added.join(", "));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
