import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { PAGES_FILE, wikimonTitle, type PageCache } from "./fetch-wikimon";

const prisma = createPrisma();

const SITE = "https://tamerdex.com";
const CACHE_DIR = path.join(__dirname, ".cache", "tamerdex");
const GAMES = [
  {
    key: "cyber-sleuth",
    path: "digimon-story-cyber-sleuth",
    media: "digimon-story-cyber-sleuth",
    graph: ["digimon-story-cyber-sleuth", "digimon-story-hackers-memory"],
  },
  {
    key: "time-stranger",
    path: "digimon-story-time-stranger",
    media: "digimon-story-time-stranger",
    graph: ["digimon-story-time-stranger"],
  },
];
const HEAD = /\{name:"((?:[^"\\]|\\.)*)",num:\d+/g;
const COND_LABELS: Record<string, string> = { Level: "Lv" };
const COLUMNS: Record<string, "hp" | "mp" | "atk" | "def" | "spi" | "spd"> = { hp: "hp", sp: "mp", atk: "atk", def: "def", int: "spi", spd: "spd" };
const RECORD = /\{name:"((?:[^"\\]|\\.)*)",num:\d+(?:(?!name:")[\s\S])*?stats:\{((?:[^{}]|\{[^{}]*\})*)\}/g;
const STAT = /(\w+):(?:\{base:(\d+)|(\d+))/g;
const SOURCE = { title: "Tamerdex", url: SITE, publisher: "Tamerdex", kind: "community", notes: "Status, árvore de evolução e requisitos de Digimon Story: Cyber Sleuth – Complete Edition e Time Stranger." };

const ALIASES: Record<string, string> = {
  Huckmon: "Hackmon",
  "Arcadiamon In-Tr.": "Arkadimon Baby",
  Socerimon: "Sorcerimon",
  "Kerpymon (Good)": "Cherubimon (Virtue)",
  Justimon: "Justimon (Blitz Arm)",
  "Sistermon B (Awake.)": "Sistermon Blanc (Awake)",
  "Sistermon C (Awake.)": "Sistermon Ciel (Awake)",
  "Omnimon MM": "Omegamon (Merciful Mode)",
  Lotosmon: "Lotusmon",
  Whamon: "Whamon Perfect",
  Scorpiomon: "Anomalocarimon",
};
const TWINS: Record<string, string> = {
  Gargomon: "Galgomon",
  Crowmon: "Yatagaramon (2006 Anime Version)",
  MegaKabuterimon: "Atlur Kabuterimon (Red)",
  Falcomon: "Falcomon (2006 Anime Version)",
  Antylamon: "Andiramon (Deva)",
  Kudamon: "Kudamon (2006 Anime Version)",
};
const SUFFIXES: Record<string, string[]> = {
  BM: ["Burst Mode", "Blast Mode"],
  FM: ["Fighter Mode", "Falldown Mode"],
  DM: ["Dragon Mode", "Destroy Mode", "Desperado Mode"],
  PM: ["Paladin Mode"],
  CM: ["Crimson Mode", "Chaos Mode"],
  SM: ["Sleep Mode", "Satan Mode"],
  RM: ["Rage Mode"],
  LM: ["Leopard Mode"],
  HM: ["Holy Mode", "Hysteric Mode"],
  WM: ["Werewolf Mode", "Wrath Mode"],
  VA: ["Valdur Arm"],
  Blk: ["(Black)", "Black"],
};
const DRY = process.argv.includes("--dry");

const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function download(game: (typeof GAMES)[number]) {
  const file = path.join(CACHE_DIR, `${game.key}.js`);
  if (await exists(file)) return readFile(file, "utf8");
  const headers = { "User-Agent": "digimon-database-importer" };
  const page = await (await fetch(`${SITE}/${game.path}/`, { headers })).text();
  const src = page.match(new RegExp(`src="(/${game.path}/app\\.js[^"]*)"`))?.[1];
  if (!src) throw new Error(`app.js não encontrado em ${SITE}/${game.path}/`);
  const res = await fetch(`${SITE}${src}`, { headers });
  if (!res.ok) throw new Error(`${SITE}${src}: HTTP ${res.status}`);
  const js = await res.text();
  await writeFile(file, js);
  return js;
}

function parse(js: string) {
  const start = js.indexOf("const DIGIDEX=");
  if (start < 0) throw new Error("Tabela DIGIDEX não encontrada.");
  const records: { name: string; stats: Partial<Record<(typeof COLUMNS)[string], number>> }[] = [];
  for (const m of js.slice(start).matchAll(RECORD)) {
    const stats: Partial<Record<(typeof COLUMNS)[string], number>> = {};
    for (const s of m[2].matchAll(STAT)) {
      const col = COLUMNS[s[1].toLowerCase()];
      if (col) stats[col] = Number(s[2] ?? s[3]);
    }
    if (Object.keys(stats).length) records.push({ name: m[1], stats });
  }
  return records;
}

function evolutions(js: string) {
  const dex = js.slice(js.indexOf("const DIGIDEX="));
  const heads = [...dex.matchAll(HEAD)];
  return heads.flatMap((h, i) => {
    const chunk = dex.slice(h.index, heads[i + 1]?.index);
    const from = chunk.match(/from:\[((?:\[[^[\]]*\],?)*)\]/)?.[1];
    if (!from) return [];
    const cond = chunk.match(/cond:\[\{([^{}]*)\}\]/)?.[1] ?? "";
    const parts = [...cond.matchAll(/"?([\w ]+?)"?:"((?:[^"\\]|\\.)*)"/g)].map(([, k, v]) =>
      k === "Additional Req" ? v.replace(/\s*,\s*/g, " + ") : `${COND_LABELS[k] ?? k} ${v.replace(/\s+%/, "%")}`,
    );
    return [{ name: h[1], req: parts.length ? parts.join(" · ") : null, from: [...from.matchAll(/\["[^"]*","((?:[^"\\]|\\.)*)"\]/g)].map((m) => m[1]) }];
  });
}

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
  const pages = (await exists(PAGES_FILE)) ? (JSON.parse(await readFile(PAGES_FILE, "utf8")) as PageCache) : null;
  const digimon = await prisma.digimon.findMany({ select: { id: true, name: true, otherNames: true } });
  const byName = new Map<string, number>();
  for (const d of digimon) if (!byName.has(norm(d.name))) byName.set(norm(d.name), d.id);
  for (const d of digimon) {
    const title = (pages && wikimonTitle(pages, d.name)) ?? "";
    const text = pages?.pages[title] ?? "";
    const dubs = [...text.matchAll(/^\|dub\d*=([^\n{<[]+)/gm)].map((m) => m[1].trim());
    for (const n of [...(d.otherNames?.split(",") ?? []), title, ...dubs]) {
      if (n.trim() && !byName.has(norm(n))) byName.set(norm(n), d.id);
    }
  }

  const nameById = new Map(digimon.map((d) => [d.id, d.name]));
  const lookup = (raw: string) => {
    const direct = byName.get(norm(ALIASES[raw] ?? raw));
    if (direct) return direct;
    const m = raw.match(/^(.+?)\s+(?:\((\w+)\)|([A-Z]{2}))$/);
    const suffixes = m ? SUFFIXES[m[2] ?? m[3]] : undefined;
    if (!m || !suffixes) return undefined;
    const bases = [m[1], nameById.get(byName.get(norm(m[1])) ?? -1)].filter((b): b is string => !!b);
    for (const b of bases) {
      for (const s of suffixes) {
        const id = byName.get(norm(`${b} ${s}`)) ?? byName.get(norm(`${s} ${b}`));
        if (id) return id;
      }
    }
    return undefined;
  };

  const source = DRY
    ? null
    : ((await prisma.source.findFirst({ where: { title: SOURCE.title } })) ?? (await prisma.source.create({ data: SOURCE })));
  if (!DRY) await prisma.gameStats.deleteMany({ where: { game: { in: GAMES.map((g) => g.key) } } });

  for (const game of GAMES) {
    const graphContexts = await prisma.evolutionContext.findMany({
      where: { media: { slug: { in: game.graph } } },
      select: { id: true, media: { select: { slug: true } }, evolution: { select: { fromId: true, toId: true } } },
    });
    const graph = new Set(graphContexts.flatMap((c) => [c.evolution.fromId, c.evolution.toId]));
    const resolve = (raw: string) => {
      const id = lookup(raw);
      const twin = TWINS[raw] ? byName.get(norm(TWINS[raw])) : undefined;
      return [...new Set([id, twin && graph.has(twin) ? twin : undefined].filter((x): x is number => x !== undefined))];
    };
    const canon = (raw: string) => {
      const ids = resolve(raw);
      return [...ids].reverse().find((id) => graph.has(id)) ?? ids[0];
    };

    const js = await download(game);
    const records = parse(js);
    const rows = new Map<number, { digimonId: number; game: string } & (typeof records)[number]["stats"]>();
    const unmatched: string[] = [];
    for (const r of records) {
      const ids = resolve(r.name);
      if (!ids.length) unmatched.push(r.name);
      for (const id of ids) if (!rows.has(id)) rows.set(id, { digimonId: id, game: game.key, ...r.stats });
    }
    if (!DRY) await prisma.gameStats.createMany({ data: [...rows.values()] });
    console.log(`${game.key}: ${records.length} Digimon lidos, ${rows.size} registros com status.`);
    if (unmatched.length) console.log(`  Sem correspondência (${unmatched.length}): ${unmatched.join(", ")}`);

    const byPair = new Map<string, number[]>();
    for (const c of graphContexts) {
      const key = `${c.evolution.fromId}-${c.evolution.toId}`;
      byPair.set(key, [...(byPair.get(key) ?? []), c.id]);
    }
    const inGame = new Set(graphContexts.filter((c) => c.media.slug === game.media).map((c) => `${c.evolution.fromId}-${c.evolution.toId}`));
    const updates = new Map<number, string>();
    const added = new Map<string, { from: number; to: number; req: string | null }>();
    for (const e of evolutions(js)) {
      const to = canon(e.name);
      for (const name of e.from) {
        const from = canon(name);
        if (from === undefined || to === undefined || from === to) continue;
        if (e.req) for (const f of resolve(name)) for (const t of resolve(e.name)) for (const id of byPair.get(`${f}-${t}`) ?? []) updates.set(id, e.req);
        const linked = resolve(name).some((f) => resolve(e.name).some((t) => inGame.has(`${f}-${t}`)));
        if (!linked) added.set(`${from}-${to}`, { from, to, req: e.req });
      }
    }

    if (!DRY && source) {
      for (const [id, req] of updates) await prisma.evolutionContext.update({ where: { id }, data: { requirements: req } });
      const media = await prisma.media.findUniqueOrThrow({ where: { slug: game.media }, select: { id: true } });
      for (const a of added.values()) {
        const evolution =
          (await prisma.evolution.findFirst({ where: { fromId: a.from, toId: a.to, kind: "normal" }, select: { id: true } })) ??
          (await prisma.evolution.create({ data: { fromId: a.from, toId: a.to, kind: "normal", status: "official", sourceId: source.id, imported: true }, select: { id: true } }));
        await prisma.evolutionContext.upsert({
          where: { evolutionId_mediaId: { evolutionId: evolution.id, mediaId: media.id } },
          create: { evolutionId: evolution.id, mediaId: media.id, requirements: a.req, status: "media", sourceId: source.id },
          update: {},
        });
      }
    }
    console.log(`  Requisitos em ${updates.size} evoluções já existentes; ${added.size} evoluções novas do jogo.`);
    if (DRY) console.log(`  Novas: ${[...added.values()].slice(0, 30).map((a) => `${nameById.get(a.from)} > ${nameById.get(a.to)}`).join(", ")}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
