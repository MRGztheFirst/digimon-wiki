import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";

const API = "https://wikimon.net/api.php";
export const WIKIMON_DIR = path.join(__dirname, ".cache", "wikimon");
export const PAGES_FILE = path.join(WIKIMON_DIR, "pages.json");
export const MEDIA_FILE = path.join(WIKIMON_DIR, "media.json");
const BATCH = 20;
const PAUSE = 800;

export type PageCache = { titles: Record<string, string>; pages: Record<string, string>; redirects?: Record<string, string> };
export type MediaCache = Record<string, { title: string; categories: string[] }>;

const TITLES: Record<string, string> = {
  "Craniamon + Enbarrmon": "Craniummon + Enbarrmon",
  ExMaquinamon: "Ex-Maquinamon",
  GEKKOMON: "Gekkomon",
  GreatGrizzlymon: "Great Gryzmon",
  HeliosBoamon: "Heliosboamon",
  MockingBirdmon: "Mockingbirdmon",
  Nightchiropmon: "Night Chiropmon",
  ScourgeChiropmon: "Scourge Chiropmon",
  "Titamon+SkullBaluchimon": "Titamon + Skull Baluchimon",
  ZombiePlutomon: "Zombie Plutomon",
  Hackmon: "Huckmon",
  Rapidmon: "Rapidmon Perfect",
  AtlurKabuterimon: "Atlur Kabuterimon (Red)",
  "Arresterdramon (Superior Mode (Brave Snatcher))": "Arresterdramon: Superior Mode (Brave Snatcher)",
  "Beelzebumon (Revolmon)": "Beelzebumon + Revolmon",
  "Beelzebumon (Starmons)": "Beelzebumon + Starmons",
  "Dorulumon (Starmons)": "Dorulumon + Starmons",
  "Dracomon (Cyberdramon)": "Dracomon + Cyberdramon",
  "Great King Sukamon": "Great King Scumon",
  "Greymon (Skull Knightmon)": "Greymon + Skull Knightmon",
  "Imperialdramon (Dragon Mode (Black))": "Imperialdramon: Dragon Mode (Black)",
  "Imperialdramon (Fighter Mode (Black))": "Imperialdramon: Fighter Mode (Black)",
  "Mail Birdramon (Golemon)": "Mail Birdramon + Golemon",
  "Metal Greymon (Cyber Launcher)": "Metal Greymon + Cyber Launcher",
  "Ofanimon (Falldown Mode (X-Antibody))": "Ofanimon: Falldown Mode (X-Antibody)",
  "Shoutmon (Dorulu Cannon)": "Shoutmon + Dorulu Cannon",
  "Shoutmon (Jet Sparrow)": "Shoutmon + Jet Sparrow",
  "Shoutmon (Star Sword)": "Shoutmon + Star Sword",
  "Shoutmon X5 (Skull Greymon)": "Shoutmon X5 + Skull Greymon",
  "WarGreymon (X-Antibody)": "War Greymon (X-Antibody)",
};

export const W_TYPE: Record<string, string> = {
  Mutation: "Mutant",
  "Ancient Mutation": "Ancient Mutant",
  Insect: "Insectoid",
  "God Man": "Deity",
  "Demon Man": "Wizard",
  Plant: "Vegetation",
  "Insectivorous Plant": "Carnivorous Vegetation",
  Fairy: "Pixie",
  "Ancient Fairy": "Ancient Pixie",
  "Flame Dragon": "Fire Dragon",
  "Small Bird": "Mini Bird",
  "Small Angel": "Mini Angel",
  "Ancient Insect": "Ancient Insectoid",
  "Ancient Plant": "Ancient Vegetation",
  "Bewitching Bird": "Mysterious Bird",
  Unknown: "Unidentified",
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

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const titleIndex = new WeakMap<PageCache, Map<string, string>>();
const key = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");

export function wikimonTitle(cache: PageCache, name: string): string | undefined {
  if (name in cache.titles) return cache.titles[name];
  let index = titleIndex.get(cache);
  if (!index) {
    index = new Map(Object.entries(cache.titles).map(([n, t]) => [key(n), t]));
    titleIndex.set(cache, index);
  }
  return index.get(key(name));
}

export async function api(params: Record<string, string>, tries = 5): Promise<any> {
  const qs = new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params });
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(`${API}?${qs}`, { headers: { "User-Agent": "digimon-database-importer" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error.info ?? json.error.code);
      return json;
    } catch (e) {
      if (i >= tries) throw e;
      await wait(2000 * i);
    }
  }
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function resolveTitles(json: any, asked: string[]) {
  const map = new Map(asked.map((t) => [t, t]));
  const step = (list: { from: string; to: string }[] | undefined) => {
    for (const { from, to } of list ?? []) for (const [k, v] of map) if (v === from) map.set(k, to);
  };
  step(json.query?.normalized);
  step(json.query?.redirects);
  return map;
}

export function mediaTitles(cache: PageCache) {
  const titles = new Set<string>();
  const link = /\[\[([^\]|#]+)(?:[^\]]*)\]\]/;
  for (const text of Object.values(cache.pages)) {
    for (const m of text.matchAll(/<ref(?:\s+name\s*=\s*"?[^>"/]+"?)?\s*>([\s\S]*?)<\/ref>|\{\{ref\|([\s\S]*?)\}\}(?!\})/g)) {
      const hit = (m[1] ?? m[2] ?? "").match(link);
      if (hit) titles.add(hit[1].trim());
    }
  }
  return [...titles];
}

async function fetchPages(names: string[]) {
  const cache = await readJson<PageCache>(PAGES_FILE, { titles: {}, pages: {} });
  for (const [n, t] of Object.entries(TITLES)) if (cache.titles[n] && cache.titles[n] !== t) cache.titles[n] = "";
  const todo = names.filter((n) => wikimonTitle(cache, n) === undefined);
  console.log(`Wikimon: ${names.length} Digimon, ${names.length - todo.length} já no cache, baixando ${todo.length}...`);
  for (let i = 0; i < todo.length; i += BATCH) {
    const asked = todo.slice(i, i + BATCH);
    const json = await api({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: asked.join("|") });
    const resolved = resolveTitles(json, asked);
    const pages = new Map<string, string>();
    for (const p of json.query?.pages ?? []) {
      const text = p.revisions?.[0]?.slots?.main?.content;
      if (typeof text === "string") pages.set(p.title, text);
    }
    for (const name of asked) {
      const title = resolved.get(name)!;
      cache.titles[name] = pages.has(title) ? title : "";
      if (pages.has(title)) cache.pages[title] = pages.get(title)!;
    }
    await writeFile(PAGES_FILE, JSON.stringify(cache));
    if ((i / BATCH) % 10 === 9) console.log(`  ${Math.min(i + BATCH, todo.length)} de ${todo.length}`);
    await wait(PAUSE);
  }
  const alt = (n: string) => TITLES[n] ?? n.replace(/\s*\(([^()]+)\)$/, ": $1");
  const retry = Object.entries(cache.titles).filter(([n, t]) => !t && alt(n) !== n).map(([n]) => n);
  for (let i = 0; i < retry.length; i += BATCH) {
    const names = retry.slice(i, i + BATCH);
    const asked = names.map(alt);
    const json = await api({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: asked.join("|") });
    const resolved = resolveTitles(json, asked);
    for (const p of json.query?.pages ?? []) {
      const text = p.revisions?.[0]?.slots?.main?.content;
      if (typeof text === "string") cache.pages[p.title] = text;
    }
    names.forEach((n, j) => {
      const title = resolved.get(asked[j])!;
      if (cache.pages[title]) cache.titles[n] = title;
    });
    await writeFile(PAGES_FILE, JSON.stringify(cache));
    await wait(PAUSE);
  }
  const missing = Object.entries(cache.titles).filter(([, t]) => !t).map(([n]) => n);
  if (missing.length) console.log(`Sem página no Wikimon (${missing.length}): ${missing.slice(0, 20).join(", ")}${missing.length > 20 ? "..." : ""}`);
  await fetchRedirects(cache);
  return cache;
}

export function evolutionTargets(text: string) {
  const out = new Set<string>();
  const start = text.search(/^==\s*Evolves From\s*==/m);
  if (start < 0) return out;
  const rest = text.slice(start);
  const end = rest.search(/^=[^=]/m);
  for (const line of (end < 0 ? rest : rest.slice(0, end)).split("\n")) {
    if (!line.startsWith("*")) continue;
    const hit = line.match(/\[\[([^\]|#]+)/);
    if (hit) out.add(hit[1].trim());
  }
  return out;
}

async function fetchRedirects(cache: PageCache) {
  cache.redirects ??= {};
  const known = new Set([...Object.keys(cache.pages), ...Object.values(cache.titles)].map(key));
  const todo = new Set<string>();
  for (const text of Object.values(cache.pages))
    for (const t of evolutionTargets(text)) if (!known.has(key(t)) && !(t in cache.redirects)) todo.add(t);
  const list = [...todo];
  for (let i = 0; i < list.length; i += 50) {
    const asked = list.slice(i, i + 50);
    const json = await api({ action: "query", redirects: "1", titles: asked.join("|") });
    const resolved = resolveTitles(json, asked);
    for (const t of asked) cache.redirects[t] = resolved.get(t)!;
    await writeFile(PAGES_FILE, JSON.stringify(cache));
    await wait(PAUSE);
  }
  console.log(`Redirecionamentos do Wikimon: ${list.length} novos.`);
}

async function fetchMedia(pages: PageCache) {
  const cache = await readJson<MediaCache>(MEDIA_FILE, {});
  const todo = mediaTitles(pages).filter((t) => !(t in cache));
  console.log(`Obras citadas: ${Object.keys(cache).length + todo.length}, buscando categorias de ${todo.length}...`);
  for (let i = 0; i < todo.length; i += 50) {
    const asked = todo.slice(i, i + 50);
    const json = await api({ action: "query", prop: "categories", cllimit: "max", redirects: "1", titles: asked.join("|") });
    const resolved = resolveTitles(json, asked);
    const cats = new Map<string, string[]>();
    for (const p of json.query?.pages ?? []) cats.set(p.title, (p.categories ?? []).map((c: { title: string }) => c.title.replace(/^Category:/, "")));
    for (const t of asked) {
      const title = resolved.get(t)!;
      cache[t] = { title, categories: cats.get(title) ?? [] };
    }
    await writeFile(MEDIA_FILE, JSON.stringify(cache));
    await wait(PAUSE);
  }
}

async function main() {
  await mkdir(WIKIMON_DIR, { recursive: true });
  const db = createPrisma();
  const names = (await db.digimon.findMany({ select: { name: true } })).map((d) => d.name);
  await db.$disconnect();
  const pages = await fetchPages(names);
  await fetchMedia(pages);
  console.log("Download do Wikimon concluído.");
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
