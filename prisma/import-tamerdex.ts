import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { compileOwn } from "./compile-own";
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
    conditions: true,
  },
  {
    key: "next-order",
    path: "digimon-world-next-order",
    media: "digimon-world-next-order",
    graph: ["digimon-world-next-order"],
    perTarget: true,
    aliases: {
      "MetalGreymon (Blue)": "Metal Greymon (Virus)",
      "Maycrackmon VM": "Meicrackmon (Vicious Mode)",
      "Omegamon Zwart D": "Omegamon Zwart Defeat",
      Cherubimon: "Cherubimon (Virtue)",
      Crusadermon: "Lord Knightmon",
      "Rapidmon (Gold)": "Rapidmon Armor",
    } as Record<string, string>,
  },
];
const HEAD = /\{name:"((?:[^"\\]|\\.)*)",num:\d+/g;
const COND_LABELS: Record<string, string> = { Level: "Lv", TF: "Care mistakes", "Key Digimon": "via", "Key Points": "Key points" };
const COLUMNS: Record<string, "hp" | "mp" | "atk" | "def" | "spi" | "spd"> = { hp: "hp", sp: "mp", atk: "atk", def: "def", int: "spi", spd: "spd" };
const RECORD = /\{name:"((?:[^"\\]|\\.)*)",num:\d+(?:(?!name:")[\s\S])*?stats:\{((?:[^{}]|\{[^{}]*\})*)\}/g;
const STAT = /(\w+):(?:\{base:(\d+)|(\d+))/g;
const SOURCE = { title: "Tamerdex", url: SITE, publisher: "Tamerdex", kind: "community", notes: "Status, árvore de evolução e requisitos de Digimon Story: Cyber Sleuth – Complete Edition, Time Stranger e Digimon World: Next Order." };

const WIKIMON_API = "https://wikimon.net/api.php";
const TS_PAGES = path.join(__dirname, ".cache", "wikimon", "time-stranger.json");
const STAT_NAMES: Record<string, string> = { "Max HP": "HP", "Max SP": "SP" };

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
  MegaKabuterimon: "AtlurKabuterimon",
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
const ONLY = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const RUN = ONLY.length ? GAMES.filter((g) => ONLY.includes(g.key)) : GAMES;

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

async function wikimonPages(titles: string[]) {
  const cache: Record<string, string | null> = (await exists(TS_PAGES)) ? JSON.parse(await readFile(TS_PAGES, "utf8")) : {};
  const todo = [...new Set(titles)].filter((t) => !(t in cache));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const qs = new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", format: "json", formatversion: "2", titles: batch.join("|") });
    const res = await fetch(`${WIKIMON_API}?${qs}`, { headers: { "User-Agent": "digimon-database-importer" } });
    if (!res.ok) throw new Error(`Wikimon: HTTP ${res.status}`);
    const json = await res.json();
    const final = new Map(batch.map((t) => [t, t]));
    for (const step of [json.query?.normalized, json.query?.redirects]) {
      for (const { from, to } of step ?? []) for (const [k, v] of final) if (v === from) final.set(k, to);
    }
    const content = new Map<string, string | null>((json.query?.pages ?? []).map((p: { title: string; revisions?: { slots: { main: { content: string } } }[] }) => [p.title, p.revisions?.[0]?.slots.main.content ?? null]));
    for (const t of batch) cache[t] = content.get(final.get(t)!) ?? null;
    await mkdir(path.dirname(TS_PAGES), { recursive: true });
    await writeFile(TS_PAGES, JSON.stringify(cache));
    console.log(`  Wikimon: ${Math.min(i + 50, todo.length)} de ${todo.length} páginas baixadas.`);
    if (i + 50 < todo.length) await new Promise((r) => setTimeout(r, 5000));
  }
  return cache;
}

function timeStrangerRequirement(text: string) {
  const start = text.search(/===\s*\{\{hdr\|Digimon Story: Time Stranger\}\}\s*===/);
  if (start < 0) return null;
  const rest = text.slice(start + 3);
  const end = rest.search(/\n==(?:=\s*\{\{hdr\||[^=])/);
  const raw = (end < 0 ? rest : rest.slice(0, end)).match(/!\s*Evolution Requirements\s*\n\|[^|\n]*\|([^\n]*)/)?.[1];
  if (!raw) return null;
  const clean = raw
    .split(/<br\s*\/?>/i)[0]
    .replace(/''+/g, "")
    .replace(/\{\{[^|}]*\|([^}]*)\}\}/g, "$1")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/^\s*Jogress:\s*/i, "")
    .replace(/^\s*(Mode Change \(from [^)]*\)):\s*Obtain (.+?) in order to unlock Mode Change/i, "$1, $2")
    .replace(/\.\s*$/, "")
    .trim();
  const parts = clean.split(/,\s*|\.\s+/).filter(Boolean).map((p) => {
    let m: RegExpMatchArray | null;
    if ((m = p.match(/^Agent Rank (\d+) or higher$/i))) return `Rank ${m[1]}`;
    if ((m = p.match(/^(\d+) ((?:Max )?HP|(?:Max )?SP|ATK|DEF|INT|SPI|SPD|Talent) or greater$/i))) return `${STAT_NAMES[m[2]] ?? m[2]} ${m[1]}`;
    if ((m = p.match(/^((?:Max )?HP|(?:Max )?SP|ATK|DEF|INT|SPI|SPD|Talent) (\d+) or greater$/i))) return `${STAT_NAMES[m[1]] ?? m[1]} ${m[2]}`;
    if ((m = p.match(/^(.+?)'s Personality is (.+)$/i))) return `${m[1]} (${m[2]})`;
    if ((m = p.match(/^(.+?) is in your possession$/i))) return m[1];
    if ((m = p.match(/^(\d+) (.+?) Agent Skills learned$/i))) return `${m[2]} ${m[1]}`;
    return p;
  });
  return parts.length ? parts.join(" · ") : null;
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

function moves(js: string) {
  const dex = js.slice(js.indexOf("const DIGIDEX="));
  const heads = [...dex.matchAll(HEAD)];
  return heads.flatMap((h, i) => {
    const list = dex.slice(h.index, heads[i + 1]?.index).match(/moves:\[((?:\{[^{}]*\},?)*)\]/)?.[1];
    return list ? [{ name: h[1], moves: [...list.matchAll(/name:"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]) }] : [];
  });
}

export async function digimonLookup(prisma: ReturnType<typeof createPrisma>) {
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
  return { pages, byName, nameById, lookup };
}

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
  const { pages, byName, nameById, lookup } = await digimonLookup(prisma);

  const source = DRY
    ? null
    : ((await prisma.source.findFirst({ where: { title: SOURCE.title } })) ?? (await prisma.source.create({ data: SOURCE })));
  if (!DRY) await prisma.gameStats.deleteMany({ where: { game: { in: RUN.map((g) => g.key) } } });

  const known = new Map<number, Set<string>>();
  for (const game of RUN) {
    const graphContexts = await prisma.evolutionContext.findMany({
      where: { media: { slug: { in: game.graph } } },
      select: { id: true, media: { select: { slug: true } }, evolution: { select: { fromId: true, toId: true } } },
    });
    const graph = new Set(graphContexts.flatMap((c) => [c.evolution.fromId, c.evolution.toId]));
    const resolve = (raw: string) => {
      const id = lookup(game.aliases?.[raw] ?? raw);
      const twin = TWINS[raw] ? byName.get(norm(TWINS[raw])) : undefined;
      return [...new Set([id, twin && graph.has(twin) ? twin : undefined].filter((x): x is number => x !== undefined))];
    };
    const canon = (raw: string) => {
      const ids = resolve(raw);
      return [...ids].reverse().find((id) => graph.has(id)) ?? ids[0];
    };

    const js = await download(game);
    for (const r of moves(js)) for (const id of resolve(r.name)) known.set(id, new Set([...(known.get(id) ?? []), ...r.moves.map(norm)]));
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
    const lost = new Set<string>();
    const byTarget = new Map<number, string>();
    for (const e of evolutions(js)) {
      const to = canon(e.name);
      if (to === undefined) lost.add(e.name);
      if (e.req) for (const t of resolve(e.name)) byTarget.set(t, e.req);
      for (const name of e.from) {
        const from = canon(name);
        if (from === undefined) lost.add(name);
        if (from === undefined || to === undefined || from === to) continue;
        if (e.req) for (const f of resolve(name)) for (const t of resolve(e.name)) for (const id of byPair.get(`${f}-${t}`) ?? []) updates.set(id, e.req);
        const linked = resolve(name).some((f) => resolve(e.name).some((t) => inGame.has(`${f}-${t}`)));
        if (!linked) added.set(`${from}-${to}`, { from, to, req: e.req });
      }
    }

    if (!DRY && source) {
      for (const [id, req] of updates) await prisma.evolutionContext.updateMany({ where: { id, NOT: { requirements: req } }, data: { requirements: req, requirementsSourceId: source.id, requirementsBasis: null } });
      const media = await prisma.media.findUniqueOrThrow({ where: { slug: game.media }, select: { id: true } });
      for (const a of added.values()) {
        const evolution =
          (await prisma.evolution.findFirst({ where: { fromId: a.from, toId: a.to, kind: "normal" }, select: { id: true } })) ??
          (await prisma.evolution.create({ data: { fromId: a.from, toId: a.to, kind: "normal", status: "official", sourceId: source.id, imported: true }, select: { id: true } }));
        await prisma.evolutionContext.upsert({
          where: { evolutionId_mediaId: { evolutionId: evolution.id, mediaId: media.id } },
          create: { evolutionId: evolution.id, mediaId: media.id, requirements: a.req, requirementsSourceId: a.req ? source.id : null, status: "media", sourceId: source.id },
          update: {},
        });
      }
    }
    if (game.perTarget) {
      const open = await prisma.evolutionContext.findMany({
        where: { media: { slug: game.media }, requirements: null, evolution: { kind: "normal", toId: { in: [...byTarget.keys()] } } },
        select: { id: true, evolution: { select: { toId: true } } },
      });
      if (!DRY && source) for (const c of open) await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: byTarget.get(c.evolution.toId), requirementsSourceId: source.id, requirementsBasis: null } });
      console.log(`  Requisitos do Digimon de destino em ${open.length} evoluções que só o Wikimon lista.`);
    }
    console.log(`  Requisitos em ${updates.size} evoluções já existentes; ${added.size} evoluções novas do jogo.`);
    if (lost.size) console.log(`  Evoluções sem correspondência (${lost.size}): ${[...lost].join(", ")}`);

    if (game.conditions) {
      const contexts = await prisma.evolutionContext.findMany({ where: { media: { slug: game.media } }, select: { id: true, evolution: { select: { toId: true } } } });
      const byTo = new Map<number, number[]>();
      for (const c of contexts) byTo.set(c.evolution.toId, [...(byTo.get(c.evolution.toId) ?? []), c.id]);
      const targets = await prisma.digimon.findMany({ where: { id: { in: [...byTo.keys()] } }, select: { id: true, name: true } });
      const titleOf = (name: string) => (pages && wikimonTitle(pages, name)) ?? name;
      const texts = await wikimonPages(targets.map((d) => titleOf(d.name)));
      const wikimon = await prisma.source.findFirst({ where: { title: "Wikimon" }, select: { id: true } });
      const missing: string[] = [];
      const samples: string[] = [];
      let filled = 0;
      for (const d of targets) {
        const text = texts[titleOf(d.name)];
        const req = text ? timeStrangerRequirement(text) : null;
        if (!req) {
          missing.push(d.name);
          continue;
        }
        const ids = byTo.get(d.id) ?? [];
        filled += ids.length;
        if (samples.length < 12) samples.push(`${d.name}: ${req}`);
        if (!DRY) await prisma.evolutionContext.updateMany({ where: { id: { in: ids } }, data: { requirements: req, requirementsSourceId: wikimon?.id ?? null } });
      }
      console.log(`  Requisitos do Wikimon em ${filled} de ${contexts.length} evoluções (${targets.length - missing.length} de ${targets.length} Digimon).`);
      if (missing.length) console.log(`  Sem requisito no Wikimon (${missing.length}): ${missing.join(", ")}`);
      if (DRY) console.log(`  Exemplos:\n    ${samples.join("\n    ")}`);
    }
    if (DRY) console.log(`  Novas: ${[...added.values()].slice(0, 30).map((a) => `${nameById.get(a.from)} > ${nameById.get(a.to)}`).join(", ")}`);
  }
  if (!DRY) await compileOwn(prisma);
  const own = await prisma.source.findFirst({ where: { kind: "own" }, select: { id: true } });
  const attacks = await prisma.attack.findMany({
    where: { digimonId: { in: [...known.keys()] }, source: { kind: "wikimon" } },
    select: { id: true, digimonId: true, name: true, localizedName: true },
  });
  const confirmed = attacks.filter((a) => [a.name, a.localizedName].some((n) => n && known.get(a.digimonId)?.has(norm(n)))).map((a) => a.id);
  if (!DRY && own) await prisma.attack.updateMany({ where: { id: { in: confirmed } }, data: { sourceId: own.id } });
  console.log(`Golpes do Wikimon confirmados no Tamerdex: ${confirmed.length} passaram para a fonte própria.`);
}

if (require.main === module) {
  main()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
