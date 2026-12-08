import { readFile } from "node:fs/promises";
import { createPrisma } from "./client";
import { PAGES_FILE, wikimonTitle, type PageCache } from "./fetch-wikimon";
import { clean, infobox, norm } from "./import-wikimon-info";

const KEEP_FIRST = /\{\{(?:ATO|AT|ATK|EQ|w|j2|ruby)\|([^{}|]*)(?:\|[^{}]*)?\}\}/gi;
const HANGUL = /[가-힯]/;
const KANA = /[぀-ヿ]/;
const jpName = (v: string | undefined) => {
  const s = clean(v)?.replace(/（/g, "(").replace(/）/g, ")").replace(/＋/g, "+").replace(/：/g, " ").replace(/\s+/g, " ").trim();
  return s && KANA.test(s) ? s : null;
};
const pageUrl = (title: string) => `https://wikimon.net/${encodeURIComponent(title.replace(/ /g, "_"))}`;

function wikiText(raw: string | undefined, joiner: string) {
  if (!raw) return null;
  let s = raw.replace(/<!--[\s\S]*?-->|<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "").replace(/\{\{br\}\}|<br\s*\/?>/gi, "\u0000");
  const named = (v: string) =>
    v.replace(/\{\{w\|[^{}|]*\|([^{}|]*)\}\}/gi, "$1").replace(/\{\{FM\|(?:l=[^{}|]*\|)?([^{}|=]*)(?:\|[^{}]*)?\}\}/g, "$1");
  for (let i = 0; i < 5; i++)
    s = named(named(s).replace(KEEP_FIRST, (_, v: string) => v.replace(/^\w+=/, ""))).replace(/\{\{[^{}]*\}\}/g, "");
  s = s
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/\s*\u0000\s*/g, joiner)
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return s && !/^\?+$/.test(s) ? s : null;
}

function attackTable(text: string) {
  const out: { name: string; desc: string | null }[] = [];
  for (const m of text.matchAll(/\{\{T\s*\n([\s\S]*?)\n\}\}/g)) {
    const rows = new Map<string, Record<string, string>>();
    for (const line of m[1].split("\n")) {
      const hit = line.match(/^\|(name|desc)(\d*|l)=(.*)$/);
      if (!hit) continue;
      const f = rows.get(hit[2]) ?? {};
      f[hit[1]] ??= hit[3].trim();
      rows.set(hit[2], f);
    }
    for (const f of rows.values()) {
      const name = wikiText(f.name, " ");
      if (!name || /\{\{--\}\}|^-+$|N\/A/.test(f.name)) continue;
      out.push({ name, desc: /MultiDesc|\{\{--\}\}/.test(f.desc ?? "") ? null : wikiText(f.desc, " ") });
    }
  }
  return out;
}

async function main() {
  const prisma = createPrisma();
  try {
    const pages = JSON.parse(await readFile(PAGES_FILE, "utf8")) as PageCache;
    const wikimon = await prisma.source.findFirst({ where: { kind: "wikimon", title: "Wikimon" } });
    if (!wikimon) throw new Error('Fonte "Wikimon" não encontrada. Rode "npm run db:seed" antes.');
    const all = await prisma.digimon.findMany({ select: { id: true, name: true, nameJp: true, profileEn: true, profileJp: true, attacks: { select: { id: true, name: true, description: true } } } });
    const profiles: string[] = [];
    const attacks: string[] = [];
    const descs: string[] = [];
    let names = 0;
    for (const d of all) {
      const title = wikimonTitle(pages, d.name);
      const text = title ? pages.pages[title] ?? "" : "";
      if (!text) continue;
      if (!d.nameJp) {
        const nameJp = jpName(infobox(text)?.kan);
        if (nameJp) {
          await prisma.digimon.update({ where: { id: d.id }, data: { nameJp } });
          names++;
        }
      }
      if (!d.profileEn && !d.profileJp) {
        const fields = infobox(text) ?? {};
        const enRaw = fields.pe ?? fields.e;
        const en = /NoProfile|SameProfile/.test(enRaw ?? "") ? null : wikiText(enRaw, " ");
        const jpRaw = wikiText(fields.pj ?? fields.j, "");
        const jp = jpRaw && !HANGUL.test(jpRaw) ? jpRaw : null;
        if (en && (jp || (jpRaw && HANGUL.test(jpRaw)))) {
          await prisma.digimon.update({
            where: { id: d.id },
            data: { profileEn: en, profileJp: jp, citations: { create: [{ sourceId: wikimon.id, field: "profile", url: pageUrl(title!) }] } },
          });
          profiles.push(d.name);
        }
      }
      const list = attackTable(text);
      for (const a of d.attacks) {
        if (a.description) continue;
        const desc = list.find((r) => norm(r.name) === norm(a.name))?.desc;
        if (!desc) continue;
        await prisma.attack.update({ where: { id: a.id }, data: { description: desc } });
        descs.push(desc);
      }
      if (!d.attacks.length) {
        if (list.length) {
          await prisma.attack.createMany({
            data: list.map((a, order) => ({ digimonId: d.id, name: a.name, description: a.desc, status: "official", sourceId: wikimon.id, order })),
          });
          attacks.push(`${d.name} (${list.map((a) => a.name).join(", ")})`);
        }
      }
    }
    console.log(`Nomes japoneses do Wikimon: ${names}.`);
    console.log(`Perfis do Wikimon: ${profiles.length}.${profiles.length ? ` ${profiles.join(", ")}.` : ""}`);
    console.log(`Golpes do Wikimon: ${attacks.length}.${attacks.length ? ` ${attacks.join("; ")}.` : ""}`);
    console.log(`Descrições de golpes do Wikimon: ${descs.length}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
