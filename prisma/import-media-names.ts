import { createPrisma } from "./client";
import { api } from "./fetch-wikimon";
import { clean } from "./import-wikimon-info";

const DRY = process.argv.includes("--dry");
const HANGUL = /[가-힯]/;
const JP = /[぀-ヿ一-鿿]/;

function field(text: string, key: string) {
  return text.match(new RegExp(`^\\|\\s*${key}\\s*=(.*)$`, "m"))?.[1];
}

async function main() {
  const prisma = createPrisma();
  try {
    const media = await prisma.media.findMany({ where: { OR: [{ nameJp: null }, { nameJp: "" }, { year: null }] }, select: { id: true, name: true, nameJp: true, year: true } });
    const texts = new Map<string, string>();
    for (let i = 0; i < media.length; i += 40) {
      const titles = media.slice(i, i + 40).map((m) => m.name);
      const json = await api({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: titles.join("|") });
      const alias = new Map(titles.map((t) => [t, t]));
      for (const list of [json.query?.normalized, json.query?.redirects]) for (const { from, to } of list ?? []) for (const [k, v] of alias) if (v === from) alias.set(k, to);
      const byTitle = new Map<string, string>((json.query?.pages ?? []).map((p: { title: string; revisions?: { slots: { main: { content: string } } }[] }) => [p.title, p.revisions?.[0]?.slots.main.content ?? ""]));
      for (const t of titles) texts.set(t, byTitle.get(alias.get(t)!) ?? "");
    }
    let names = 0;
    let years = 0;
    for (const m of media) {
      const text = texts.get(m.name) ?? "";
      if (!text) continue;
      const data: { nameJp?: string; year?: number } = {};
      const kan = clean(field(text, "kan"))?.replace(/\s+/g, " ").trim();
      if (!m.nameJp && kan && JP.test(kan) && !HANGUL.test(kan)) data.nameJp = kan;
      const year = Number(text.match(/^\|\s*rdate\d*\s*=.*?((?:19|20)\d{2})/m)?.[1]);
      if (!m.year && year) data.year = year;
      if (data.nameJp) names++;
      if (data.year) years++;
      if (!DRY && Object.keys(data).length) await prisma.media.update({ where: { id: m.id }, data });
    }
    console.log(`${DRY ? "[simulação] " : ""}Obras: ${names} nomes japoneses e ${years} anos de lançamento, de ${media.length} incompletas.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
