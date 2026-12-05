import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { PAGES_FILE, wikimonTitle, type PageCache } from "./fetch-wikimon";
import { clean, norm } from "./import-wikimon-info";
import { OWN_SOURCE } from "../src/lib/own-source";

type Detail = { en: string[]; jp: string[]; nameJp: string };
type Row = { name: string; kan: string; dubs: string[]; desc?: string };

const CACHE_FILE = path.join(__dirname, ".cache", "refbook", "details.json");
const DRY = process.argv.includes("--dry");
const PARALLEL = 4;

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

async function page(lang: "reference_en" | "reference", id: string) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(`https://digimon.net/${lang}/detail.php?directory_name=${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.text()).split("p-refDetail__content")[1] ?? "";
      const name = htmlText(body.match(/c-titleSet__main[^>]*>([\s\S]*?)<\/h3>/)?.[1] ?? "");
      const moves = [...body.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)].find((m) => /Special Move|必殺技/.test(htmlText(m[1])))?.[2] ?? "";
      return { name, moves: htmlText(moves).split(/\n|・/).map((m) => m.trim()).filter(Boolean) };
    } catch (e) {
      if (i >= 4) throw e;
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
}

async function loadDetails(ids: string[]) {
  const cache = JSON.parse(await readFile(CACHE_FILE, "utf8").catch(() => "{}")) as Record<string, Detail>;
  const todo = ids.filter((id) => !cache[id]);
  console.log(`Reference Book: ${ids.length} fichas, ${ids.length - todo.length} no cache, baixando ${todo.length}...`);
  await mkdir(path.dirname(CACHE_FILE), { recursive: true });
  for (let i = 0; i < todo.length; i += PARALLEL) {
    await Promise.all(
      todo.slice(i, i + PARALLEL).map(async (id) => {
        const [en, jp] = await Promise.all([page("reference_en", id), page("reference", id)]);
        cache[id] = { en: en.moves, jp: jp.moves, nameJp: jp.name };
      }),
    );
    if ((i / PARALLEL) % 25 === 24) {
      await writeFile(CACHE_FILE, JSON.stringify(cache));
      console.log(`  ${Math.min(i + PARALLEL, todo.length)} de ${todo.length}`);
    }
  }
  await writeFile(CACHE_FILE, JSON.stringify(cache));
  return cache;
}

function wikimonRows(text: string) {
  const rows = new Map<string, Record<string, string>>();
  for (const m of text.matchAll(/\{\{T\s*\n([\s\S]*?)\n\}\}/g)) {
    for (const line of m[1].split("\n")) {
      const hit = line.match(/^\|(name|kan|d|desc)(\d*|l)=(.*)$/);
      if (!hit) continue;
      const key = `${m.index}:${hit[2]}`;
      const row = rows.get(key) ?? {};
      row[hit[1]] ??= hit[3].trim();
      rows.set(key, row);
    }
  }
  const out: Row[] = [];
  for (const r of rows.values()) {
    let raw = r.name?.replace(/\{\{(?:w|AT|ATK)\|([^{}|]*)(?:\|([^{}|]*))?\}\}/gi, (_, a: string, b?: string) => b ?? a);
    for (let i = 0; i < 3; i++) raw = raw?.replace(/\{\{[^{}]*\}\}/g, "");
    const name = clean(raw);
    if (!name || /^-+$|^\?+$|N\/A/.test(name)) continue;
    const dubs = (r.d ?? "").replace(/<ref[\s\S]*?<\/ref>|<ref[^>]*\/>|\{\{[^{}]*\}\}/g, "").split(",").map((s) => norm(s)).filter(Boolean);
    out.push({ name, kan: kana(r.kan ?? ""), dubs, desc: r.desc });
  }
  return out;
}

const kana = (s: string) =>
  s
    .replace(/<ref[\s\S]*?<\/ref>|<ref[^>]*\/>|\{\{[^{}]*\}\}|<[^>]+>/g, "")
    .normalize("NFKC")
    .replace(/[\s・･:：!！?？「」『』"'.,、。=＝\-‐‑–—~〜]/g, "");

async function typeOptions(lang: "reference_en" | "reference") {
  const html = await (await fetch(`https://digimon.net/${lang}/`)).text();
  const select = html.split('name="type"')[1]?.split("</select>")[0] ?? "";
  return [...select.matchAll(/<option value="([^"]+)"/g)].map((m) => htmlText(m[1]));
}

async function typeNames(prisma: ReturnType<typeof createPrisma>) {
  const [en, jp] = await Promise.all([typeOptions("reference_en"), typeOptions("reference")]);
  if (!en.length || en.length !== jp.length) return console.log("Tipos do Reference Book: listas em inglês e japonês não batem, nada mudou.");
  const official = new Map(en.map((e, i) => [norm(e), jp[i]]));
  let done = 0;
  for (const t of await prisma.digimonType.findMany({ select: { id: true, name: true, nameJp: true } })) {
    const nameJp = official.get(norm(t.name));
    if (!nameJp || nameJp === t.nameJp || /^[\x00-\x7f]+$/.test(nameJp)) continue;
    if (!DRY) await prisma.digimonType.update({ where: { id: t.id }, data: { nameJp } });
    done++;
  }
  console.log(`Tipos com nome japonês oficial: ${done}.`);
}

const jpName = (s: string) => s.normalize("NFKC").replace(/:/g, " ").replace(/\s+/g, " ").trim();

async function main() {
  const prisma = createPrisma();
  try {
    const [refbook, wikimon] = await Promise.all([
      prisma.source.findFirst({ where: { kind: "reference-book" }, select: { id: true } }),
      prisma.source.findFirst({ where: { kind: "wikimon", title: "Wikimon" }, select: { id: true } }),
    ]);
    if (!refbook || !wikimon) throw new Error('Fontes não encontradas. Rode "npm run db:seed" antes.');
    const found = await prisma.source.findFirst({ where: { title: OWN_SOURCE.title } });
    const own = found ? await prisma.source.update({ where: { id: found.id }, data: OWN_SOURCE }) : await prisma.source.create({ data: OWN_SOURCE });
    await typeNames(prisma);
    const pages = JSON.parse(await readFile(PAGES_FILE, "utf8")) as PageCache;
    const cites = await prisma.citation.findMany({
      where: { sourceId: refbook.id, field: "classification" },
      select: { url: true, digimon: { select: { id: true, name: true, nameJp: true, attacks: { select: { id: true, name: true, localizedName: true, sourceId: true, order: true } } } } },
    });
    const pairs = cites.flatMap((c) => {
      const id = c.url && new URL(c.url).searchParams.get("directory_name");
      return id && c.digimon ? [{ id, d: c.digimon }] : [];
    });
    const details = await loadDetails([...new Set(pairs.map((p) => p.id))]);

    const counts = { confirmed: 0, added: 0, localized: 0, names: 0, unmatched: 0 };
    const unmatched: string[] = [];
    const renamed: string[] = [];
    const seen = new Set<number>();
    const shared = new Set(pairs.map((p) => p.id).filter((id, i, all) => all.indexOf(id) !== i));
    for (const { id, d } of pairs) {
      if (seen.has(d.id)) continue;
      seen.add(d.id);
      const det = details[id];
      if (!det) continue;
      const nameJp = det.nameJp && jpName(det.nameJp);
      const vaguer = !!d.nameJp && nameJp.length < d.nameJp.length && d.nameJp.normalize("NFKC").startsWith(nameJp);
      if (nameJp && nameJp !== d.nameJp && !shared.has(id) && !vaguer) {
        if (d.nameJp) renamed.push(`${d.name}: ${d.nameJp} → ${nameJp}`);
        counts.names++;
        if (!DRY) await prisma.digimon.update({ where: { id: d.id }, data: { nameJp } });
      }
      const title = wikimonTitle(pages, d.name);
      const rows = title ? wikimonRows(pages.pages[title] ?? "") : [];
      let order = Math.max(-1, ...d.attacks.map((a) => a.order)) + 1;
      const paired = det.en.length === det.jp.length;
      for (const [i, en] of det.en.entries()) {
        const jp = paired ? kana(det.jp[i]) : "";
        const row = (jp && rows.find((r) => r.kan === jp)) || rows.find((r) => r.dubs.includes(norm(en)) || norm(r.name) === norm(en));
        const attack = d.attacks.find((a) => (row && norm(a.name) === norm(row.name)) || norm(a.name) === norm(en) || (a.localizedName && norm(a.localizedName) === norm(en)));
        const localizedName = row && norm(row.name) !== norm(en) ? en : null;
        if (attack) {
          const data: { sourceId?: number; localizedName?: string } = {};
          if (row && attack.sourceId !== own.id && attack.sourceId !== refbook.id) data.sourceId = own.id;
          if (!row && attack.sourceId == null) data.sourceId = refbook.id;
          if (localizedName && !attack.localizedName) data.localizedName = localizedName;
          if (data.sourceId === own.id) counts.confirmed++;
          if (data.localizedName) counts.localized++;
          if (!DRY && Object.keys(data).length) await prisma.attack.update({ where: { id: attack.id }, data });
          continue;
        }
        if (!row) {
          counts.unmatched++;
          unmatched.push(`${d.name}: ${en}`);
          continue;
        }
        counts.added++;
        if (!DRY) await prisma.attack.create({ data: { digimonId: d.id, name: row.name, localizedName, status: "official", sourceId: own.id, order: order++ } });
      }
    }
    console.log(`${DRY ? "[simulação] " : ""}Golpes conferidos no Reference Book e no Wikimon: ${counts.confirmed} passaram para "${own.title}", ${counts.added} novos.`);
    console.log(`Nomes oficiais em inglês: ${counts.localized}. Golpes do Reference Book sem par no Wikimon, deixados como estão: ${counts.unmatched}.`);
    console.log(`Nomes japoneses oficiais: ${counts.names}${renamed.length ? ` (${renamed.length} trocados: ${renamed.slice(0, 40).join("; ")})` : ""}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
