import { readFile } from "node:fs/promises";
import { createPrisma } from "./client";
import { MEDIA_FILE, PAGES_FILE, wikimonTitle, type MediaCache, type PageCache } from "./fetch-wikimon";

const prisma = createPrisma();
const dry = process.argv.includes("--dry");

const SECTIONS = new Set(["Anime", "Live Action", "Manga", "Novel", "Drama CDs", "Video Games", "Virtual Pets", "TCG", "Live Readings"]);

const ALIASES: Record<string, string> = {
  "Digimon Adventure:": "digimon-adventure-2020",
  "Digimon Masters": "digimon-masters-online",
  "Digimon World -next 0rder-": "digimon-world-next-order",
  "Digimon World -next 0rder- International Edition": "digimon-world-next-order",
  "Digimon Story: Cyber Sleuth Hacker's Memory": "digimon-story-hackers-memory",
  "Digimon Card Game": "digimon-card-game",
  "Digimon Story: Sunburst": "digimon-story-sunburst-moonlight",
  "Digimon Story: Moonlight": "digimon-story-sunburst-moonlight",
  "Digimon Story Sunburst": "digimon-story-sunburst-moonlight",
  "Digimon Story Moonlight": "digimon-story-sunburst-moonlight",
  "Digimon World -next 0rder-International Edition": "digimon-world-next-order",
  "Digimon Story: Super Xros Wars Blue": "digimon-story-super-xros-wars",
  "Digimon Story: Super Xros Wars Red": "digimon-story-super-xros-wars",
  "Digimon Adventure: Our War Game!": "bokura-no-war-game",
  "Digimon Xros Wars: The Evil Death Generals and the Seven Kingdoms": "digimon-xros-wars",
  "Digimon Xros Wars: The Young Hunters Who Leapt Through Time": "digimon-xros-wars",
  "Digimon Pendulum Ver 1.0 Nature Spirits": "pendulum-1-0",
  "Digimon Pendulum Ver 1 Nature Spirits": "pendulum-1-0",
  "Digimon Pendulum Ver 1.5 Nature Spirits": "pendulum-1-5-nature-spirits",
  "Digimon Pendulum Ver. 2.5 Deep Savers": "pendulum-2-5-deep-savers",
  "Digimon Pendulum Ver 3.0 Nightmare Soldiers": "pendulum-3-0",
  "Pendulum Ver. 3.0": "pendulum-3-0",
  "Digimon Pendulum Ver 3.5 Nightmare Soldiers": "pendulum-3-5-nightmare-soldiers",
  "Digimon Pendulum 4.0": "pendulum-4-0",
  "Digimon Pendulum 4.0 Wind Guardians": "pendulum-4-0",
  "Digimon Pendulum 4.5 Wind Guardians": "pendulum-4-5-wind-guardians",
  "Digimon Pendulum Ver. 5.0": "pendulum-5-0",
  "Digimon Pendulum 5.0": "pendulum-5-0",
  "Digimon Pendulum Ver. 5.5 Metal Empire": "pendulum-5-5-metal-empire",
  "Digimon Pendulum X 3.0": "pendulum-x-3-0",
  "Digimon Pendulum Cycle Ver. 10": "digimon-pendulum-cycle",
  "Digivice iC Version 10X": "digivice-ic-10x",
  "Digimnon Story: Lost Evolution": "digimon-story-lost-evolution",
  "Digimon Savers: Ultimate Power! Activate Burst Mode!!": "digimon-savers-the-movie-ultimate-power-activate-burst-mode",
};

const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
const clean = (s: string) => s.replace(/[‎‏​]/g, "").split("#")[0].trim();

async function counts() {
  const [digimon, appearance, media, evolution, attack, source] = await Promise.all([
    prisma.digimon.count(),
    prisma.appearance.count(),
    prisma.media.count(),
    prisma.evolution.count(),
    prisma.attack.count(),
    prisma.source.count(),
  ]);
  const withAppearance = (await prisma.appearance.groupBy({ by: ["digimonId"] })).length;
  return { digimon, appearance, withAppearance, media, evolution, attack, source };
}

async function main() {
  const pages = JSON.parse(await readFile(PAGES_FILE, "utf8")) as PageCache;
  const mediaCache = JSON.parse(await readFile(MEDIA_FILE, "utf8")) as MediaCache;

  const wikimon = await prisma.source.findFirst({ where: { kind: "wikimon", title: "Wikimon" } });
  if (!wikimon) throw new Error('Fonte "Wikimon" não encontrada.');

  const before = await counts();
  console.log("Antes:", before);

  const media = await prisma.media.findMany({ select: { id: true, slug: true, name: true } });
  const bySlug = new Map(media.map((m) => [m.slug, m.id]));
  const byName = new Map(media.map((m) => [norm(m.name), m.id]));
  const unknown = Object.values(ALIASES).filter((s) => !bySlug.has(s));
  if (unknown.length) throw new Error(`Apelido apontando pra obra que não existe: ${unknown.join(", ")}`);
  const match = (raw: string, label?: string) => {
    const title = clean(raw);
    for (const t of [title, mediaCache[title]?.title, label && clean(label)]) {
      if (!t) continue;
      if (ALIASES[t]) return bySlug.get(ALIASES[t]);
      const id = byName.get(norm(t));
      if (id) return id;
    }
    return undefined;
  };

  const taken = new Set((await prisma.appearance.findMany({ select: { digimonId: true, mediaId: true } })).map((a) => `${a.digimonId}:${a.mediaId}`));
  const digimon = await prisma.digimon.findMany({ select: { id: true, name: true } });
  const rows: { digimonId: number; mediaId: number; status: string; sourceId: number }[] = [];
  const missing = new Map<string, number>();
  const noPage: string[] = [];

  for (const d of digimon) {
    const title = wikimonTitle(pages, d.name) ?? (pages.pages[d.name] ? d.name : undefined);
    const text = title ? pages.pages[title] : undefined;
    if (!text) {
      noPage.push(d.name);
      continue;
    }
    const body = text.split(/\n=Image Gallery=/)[0];
    for (const part of body.split(/\n==(?=[^=])/).slice(1)) {
      if (!SECTIONS.has(part.slice(0, part.indexOf("==")).trim())) continue;
      for (const heading of part.matchAll(/\n===+([^\n]*?)===+/g)) {
        for (const h of heading[1].matchAll(/\{\{hdr\|([^|}]+)(?:\|([^}]+))?\}\}/g)) {
          const mediaId = match(h[1], h[2]);
          if (!mediaId) {
            const name = clean(h[1]);
            missing.set(name, (missing.get(name) ?? 0) + 1);
            continue;
          }
          const key = `${d.id}:${mediaId}`;
          if (taken.has(key)) continue;
          taken.add(key);
          rows.push({ digimonId: d.id, mediaId, status: "media", sourceId: wikimon.id });
        }
      }
    }
  }

  console.log(`Aparições novas: ${rows.length}, em ${new Set(rows.map((r) => r.digimonId)).size} Digimon.`);
  console.log(`Digimon sem página no cache do Wikimon: ${noPage.length}`);
  console.log(`Obras citadas no Wikimon que não existem no banco (ignoradas): ${missing.size}`);
  console.log(
    [...missing]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([n, c]) => `  ${c}  ${n}`)
      .join("\n"),
  );

  if (dry) return;
  for (let i = 0; i < rows.length; i += 2000) await prisma.appearance.createMany({ data: rows.slice(i, i + 2000) });

  const after = await counts();
  console.log("Depois:", after);
  const lost = (Object.keys(before) as (keyof typeof before)[]).filter((k) => after[k] < before[k]);
  console.log(lost.length ? `ATENÇÃO, diminuiu: ${lost.join(", ")}` : "Nada foi perdido.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
