import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";

const prisma = createPrisma();

const API = "https://wikimon.net/api.php";
const CACHE_DIR = path.join(__dirname, ".cache", "wikimon");
const GAMES = [
  { key: "sunburst-moonlight", media: "digimon-story-sunburst-moonlight", section: "Digimon Story: Sunburst & Moonlight", xros: false },
  { key: "super-xros-wars", media: "digimon-story-super-xros-wars", section: "Digimon Story: Super Xros Wars", xros: true },
  { key: "lost-evolution", media: "digimon-story-lost-evolution", section: "Digimon Story: Lost Evolution", xros: false, template: "DSLE" },
  { key: "d-project", media: "digital-monster-d-project", section: "Digital Monster: D-Project", xros: false },
  { key: "digimon-story", media: "digimon-story", section: "Digimon Story", xros: false, prose: true },
  { key: "digimon-rpg", media: "digimon-rpg", section: "Digimon RPG", xros: false, prose: true },
  { key: "digimon-masters", media: "digimon-masters-online", section: "Digimon Masters", xros: false, prose: true },
];
const DRY = process.argv.includes("--dry");
const ALIASES: Record<string, string> = { Pinochimon: "Pinocchimon", Orgemon: "Ogremon", "Rapidmon Perfect": "Rapidmon" };

const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function pages(file: string, titles: string[]) {
  const cache: Record<string, string | null> = (await exists(file)) ? JSON.parse(await readFile(file, "utf8")) : {};
  const todo = [...new Set(titles)].filter((t) => !(t in cache));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const qs = new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", format: "json", formatversion: "2", titles: batch.join("|") });
    const res = await fetch(`${API}?${qs}`, { headers: { "User-Agent": "digimon-database-importer" } });
    if (!res.ok) throw new Error(`Wikimon: HTTP ${res.status}`);
    const json = await res.json();
    const final = new Map(batch.map((t) => [t, t]));
    for (const step of [json.query?.normalized, json.query?.redirects]) {
      for (const { from, to } of step ?? []) for (const [k, v] of final) if (v === from) final.set(k, to);
    }
    const content = new Map<string, string | null>((json.query?.pages ?? []).map((p: { title: string; revisions?: { slots: { main: { content: string } } }[] }) => [p.title, p.revisions?.[0]?.slots.main.content ?? null]));
    for (const t of batch) cache[t] = content.get(final.get(t)!) ?? null;
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(cache));
    console.log(`  Wikimon: ${Math.min(i + 50, todo.length)} de ${todo.length} páginas baixadas.`);
    if (i + 50 < todo.length) await new Promise((r) => setTimeout(r, 5000));
  }
  return cache;
}

const plain = (s: string) =>
  s
    .replace(/''+/g, "")
    .replace(/\{\{[^|}]*\|([^}|]*)[^}]*\}\}/g, "$1")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/<[^>]+>/g, "")
    .trim();

function requirement(raw: string | undefined) {
  if (!raw) return null;
  const text = plain(raw.split(/<br\s*\/?>/i)[0]).replace(/\.\s*$/, "");
  if (!text || /^[-–—]$|^none$/i.test(text)) return null;
  const parts = text.split(/\s*,\s*/).filter(Boolean).map((p) => {
    const m = p.match(/^Level (\d+)$/i);
    return m ? `Lv ${m[1]}` : p.charAt(0).toUpperCase() + p.slice(1);
  });
  return parts.join(" · ");
}

function block(text: string, section: string) {
  const marks = [...text.matchAll(/''([^'\n]+?)'' Gameplay Data/g)];
  const k = marks.findIndex((m) => m[1].trim() === section);
  if (k < 0) return null;
  return text.slice(marks[k].index, marks[k + 1]?.index ?? text.length);
}

function evolutionInfo(body: string) {
  const row = (label: string) => body.match(new RegExp(`!\\s*(?:colspan=\\d+\\s*\\|)?\\s*${label}\\s*\\n\\|[^|\\n]*\\|([^\\n]*)((?:\\n\\*[^\\n]*)*)`));
  const evo = row("Evolution Requirements");
  const jog = row("Jogress Requirements");
  const pairs = [...(jog?.[2] ?? "").matchAll(/^\*(.+)$/gm)].map((m) => {
    const names = [...m[1].matchAll(/\[\[([^\]|#]+)/g)].map((x) => x[1].trim());
    const any = m[1].match(/Any (\d+) of/i)?.[1];
    return { names, label: any ? `Any ${any} of ${names.join(", ")}` : names.join(" + ") };
  });
  return { normal: requirement(evo?.[1]), jogress: requirement(jog?.[1]), pairs };
}

function fusions(body: string) {
  const lines = body.split("\n");
  const start = lines.findIndex((l) => /^!.*DigiFusion to/.test(l));
  if (start < 0) return [];
  const found: { target: string; partners: string[]; req: string }[] = [];
  for (let i = start + 1; i < lines.length && !lines[i].startsWith("!"); i++) {
    const line = lines[i];
    if (!/^\*(?!\*)/.test(line) || !/^\*\*/.test(lines[i + 1] ?? "")) continue;
    const version = line.match(/<span[^>]*>\s*(Blue|Red):\s*<\/span>/i)?.[1];
    const [head, rest = ""] = line.replace(/'''\s*<span[^>]*>[^<]*<\/span>\s*'''/gi, "").split(/<br\s*\/?>/i);
    const target = head.match(/\[\[([^\]|#]+)/)?.[1]?.trim();
    const partners = [...rest.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim());
    const req = requirement(lines[i + 1].replace(/^\*\*\s*/, ""));
    if (target && req) found.push({ target, partners, req: version ? `${req} · ${version} ver.` : req });
  }
  return found;
}

async function importXros(game: (typeof GAMES)[number], source: number | null) {
  const contexts = await prisma.evolutionContext.findMany({
    where: { media: { slug: game.media }, evolution: { kind: "normal" } },
    select: { id: true, evolution: { select: { from: { select: { name: true } }, to: { select: { name: true } } } } },
  });
  const names = [...new Set(contexts.flatMap((c) => [c.evolution.from.name, c.evolution.to.name]))];
  const alt = (name: string) => name.replace(/ \(([^()]+)\)$/, ": $1");
  const texts = await pages(path.join(CACHE_DIR, `${game.key}.json`), [...names, ...names.map(alt).filter((t) => !names.includes(t))]);
  const votes = new Map<string, Map<string, Map<string, { label: string; n: number }>>>();
  for (const name of names) {
    const text = texts[name] ?? texts[alt(name)];
    const body = text ? block(text, game.section) : null;
    for (const f of body ? fusions(body) : []) {
      const parts = [name, ...f.partners];
      const recipe = parts.map(norm).sort().join("+");
      const label = f.partners.length ? `${f.req} · ${parts.join(" + ")}` : f.req;
      for (const from of parts) {
        const edge = `${norm(from)}>${norm(f.target)}`;
        const byReq = votes.get(edge) ?? new Map<string, Map<string, { label: string; n: number }>>();
        const recipes = byReq.get(f.req) ?? new Map<string, { label: string; n: number }>();
        const r = recipes.get(recipe) ?? { label, n: 0 };
        r.n++;
        recipes.set(recipe, r);
        byReq.set(f.req, recipes);
        votes.set(edge, byReq);
      }
    }
  }
  const byPair = new Map([...votes].map(([edge, byReq]) => [edge, [...byReq.values()].map((recipes) => [...recipes.values()].sort((a, b) => b.n - a.n)[0].label)]));
  const updates = new Map<number, string>();
  const missing: string[] = [];
  for (const c of contexts) {
    const { from, to } = { from: c.evolution.from.name, to: c.evolution.to.name };
    const reqs = [from, alt(from)].flatMap((f) => [to, alt(to)].map((t) => byPair.get(`${norm(f)}>${norm(t)}`))).find(Boolean);
    if (!reqs) {
      missing.push(`${from} > ${to}`);
      continue;
    }
    updates.set(c.id, reqs.join(" / "));
  }
  if (!DRY) for (const [id, req] of updates) await prisma.evolutionContext.update({ where: { id }, data: { requirements: req, requirementsSourceId: source } });
  console.log(`${game.key}: requisitos em ${updates.size} de ${contexts.length} evoluções.`);
  if (missing.length) console.log(`  Sem requisito no Wikimon (${missing.length}): ${missing.slice(0, 60).join(", ")}`);
  if (DRY) console.log(`  Exemplos:\n    ${[...updates].slice(0, 15).map(([id, r]) => `${contexts.find((c) => c.id === id)!.evolution.from.name} > ${contexts.find((c) => c.id === id)!.evolution.to.name}: ${r}`).join("\n    ")}`);
}

function sectionText(text: string, section: string) {
  const heads = [...text.matchAll(/^(={2,4})(.*?)\1\s*$/gm)];
  return heads
    .filter((h) => [...h[2].matchAll(/\{\{hdr\|([^|}]+)/g)].some((x) => x[1].trim() === section))
    .map((h) => text.slice(h.index + h[0].length, heads[heads.indexOf(h) + 1]?.index ?? text.length))
    .join("\n");
}

function proseCondition(cond: string) {
  const parts = cond.split(/\s*(?:,|\band\b|\bbut\b)\s*/).filter(Boolean);
  const out: string[] = [];
  for (const [i, p] of parts.entries()) {
    let m: RegExpMatchArray | null;
    if (i === 0 && (m = p.match(/^(?:(?:above|over|at)\s+)*(?:(?:level|lv\.?)\s*)?(\d+)$/i))) out.push(`Lv ${m[1]}`);
    else if ((m = p.match(/^(?:(?:above|over|at)\s+)*(?:level|lv\.?)\s*(?:is\s+)?(?:(?:above|over)\s+)?(\d+)$/i))) out.push(`Lv ${m[1]}`);
    else if ((m = p.match(/^(.+? EXP) level ([\d,]+)$/i))) out.push(`${m[1]} ${m[2]}`);
    else if ((m = p.match(/^(.+?) (?:above|over) ([\d,]+%?)$/i))) out.push(`${m[1]} ${m[2]}`);
    else if ((m = p.match(/^by ((?:[A-Z][w-]* )*Evolution)$/))) out.push(m[1]);
    else if ((m = p.match(/^requires? (?:the |an? )?(.+? item)$/i))) out.push(m[1]);
    else if ((m = p.match(/^needs? to be holding (?:the )?(.+)$/i))) out.push(m[1]);
    else if ((m = p.match(/^needs? to have (?:already )?befriended (?:another )?(.+)$/i))) out.push(`Befriended ${m[1]}`);
    else if (/^[A-Za-z][\w'-]*(?: [\w'-]+){0,2} (?:below |under )?[\d,]+%?$/.test(p)) out.push(p);
    else return null;
  }
  return out.length ? out.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" · ") : null;
}

const COND = / if |⟩\s*\(?(?:(?:at|over|above) (?:level|lv)|by (?:[A-Z][\w-]* )*Evolution)/i;

function proseEdges(text: string, section: string) {
  const body = plain(sectionText(text, section).replace(/\{\{[^|}]*\|([^}|]*)[^}]*\}\}/g, "$1").replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (link, target: string, shown?: string) => (/^(?:File:|Image:|Category:|Evolution)/i.test(target) ? link : `${shown ?? target}⟨${target}⟩`)));
  const found: { dir: "from" | "to"; other: string; link: string; req: string }[] = [];
  const clauses = body.split(/(?<=\.)\s+/).flatMap((s) => s.split(/,?\s+and (?:\w+ )?(?:can )?(?=evolves? (?:to|into)\b)/i).map((text, i, all) => ({ text, chained: all.slice(0, i).some((p) => /\bevolves? (?:to|into)\b/i.test(p)) })));
  for (const { text: sentence, chained } of clauses) {
    const m = sentence.match(/\b(evolved from|evolves? from|evolves? to|evolves? into)\s+(.+?)(?:,?\s+or (?:can be )?found\b.*)?\.?$/i);
    if (!m) continue;
    const dir = /from/i.test(m[1]) ? "from" : "to";
    if (chained && dir === "to") continue;
    const pieces: string[] = [];
    for (const piece of m[2].split(/,\s*(?:or\s+|and\s+)?(?=[A-Z])|\s+or\s+(?=[A-Z])/)) {
      if (COND.test(piece) || !pieces.length) pieces.push(piece);
      else pieces[pieces.length - 1] += `, ${piece}`;
    }
    for (const [i, piece] of pieces.entries()) {
      if (i > 0 && dir === "to" && !/ if /.test(piece) && !/\sor\s/.test(m[2])) continue;
      const c = piece.match(/^(.+?) if (.+)$/) ??piece.match(/^([^⟩]+⟩)\s*\(?((?:(?:at|over|above) (?:level|lv\.?) ?\d+|by (?:[A-Z][\w-]* )*Evolution)(?: and requires? [^)]+? item)?)\)?(?=$|,|\s+and\b)/i);
      const req = c ? proseCondition(c[2].replace(/⟨[^⟩]*⟩/g, "").trim()) : null;
      if (!c || !req) continue;
      const other = c[1].replace(/⟨[^⟩]*⟩/g, "").trim();
      found.push({ dir, other, link: c[1].match(/⟨([^⟩]*)⟩/)?.[1].trim() ?? other, req });
    }
  }
  return found;
}

async function importProse(game: (typeof GAMES)[number], source: number | null) {
  const contexts = await prisma.evolutionContext.findMany({
    where: { media: { slug: game.media }, evolution: { kind: "normal" } },
    select: { id: true, evolution: { select: { from: { select: { name: true } }, to: { select: { name: true } } } } },
  });
  const index = await digimonIndex();
  const names = new Set(contexts.flatMap((c) => [c.evolution.from.name, c.evolution.to.name]));
  const fromTarget = new Map<string, string>();
  const fromSource = new Map<string, string>();
  const found = new Map<string, { from: number; to: number }>();
  const seen = new Set<string>();
  for (let round = 0; round < 6; round++) {
    const todo = [...names].filter((n) => !seen.has(n));
    if (!todo.length) break;
    todo.forEach((n) => seen.add(n));
    const texts = await pages(path.join(CACHE_DIR, `${game.key}.json`), todo);
    for (const name of todo) {
      const self = index.get(norm(name));
      for (const e of texts[name] ? proseEdges(texts[name]!, game.section) : []) {
        const other = index.get(norm(ALIASES[e.link] ?? e.link)) ?? index.get(norm(ALIASES[e.other] ?? e.other));
        const [from, to] = e.dir === "from" ? [other, self] : [self, other];
        if (!from || !to || from.id === to.id) continue;
        const key = `${norm(from.name)}>${norm(to.name)}`;
        (e.dir === "from" ? fromTarget : fromSource).set(key, e.req);
        found.set(key, { from: from.id, to: to.id });
        names.add(other!.name);
      }
    }
  }
  const known = new Set(contexts.map((c) => `${norm(c.evolution.from.name)}>${norm(c.evolution.to.name)}`));
  const added = [...found].filter(([k]) => !known.has(k)).map(([, e]) => e);
  if (!DRY) await addEdges(game.media, added, source);
  console.log(`${game.key}: ${added.length} evoluções novas lidas do texto do Wikimon.`);
  if (!DRY && added.length) {
    contexts.splice(0, contexts.length, ...(await prisma.evolutionContext.findMany({
      where: { media: { slug: game.media }, evolution: { kind: "normal" } },
      select: { id: true, evolution: { select: { from: { select: { name: true } }, to: { select: { name: true } } } } },
    })));
  }
  const updates = new Map<number, string>();
  const samples: string[] = [];
  for (const c of contexts) {
    const key = `${norm(c.evolution.from.name)}>${norm(c.evolution.to.name)}`;
    const req = fromTarget.get(key) ?? fromSource.get(key);
    if (!req) continue;
    updates.set(c.id, req);
    if (samples.length < 25) samples.push(`${c.evolution.from.name} > ${c.evolution.to.name}: ${req}`);
  }
  if (!DRY) for (const [id, req] of updates) await prisma.evolutionContext.update({ where: { id }, data: { requirements: req, requirementsSourceId: source } });
  console.log(`${game.key}: requisitos em ${updates.size} de ${contexts.length} evoluções.`);
  if (DRY) console.log(`  Exemplos:\n    ${samples.join("\n    ")}`);
}

function evolvesTo(template: string) {
  const at = template.search(/^!\s*Evolves to\s*$/m);
  if (at < 0) return [];
  const rest = template.slice(at).split("\n").slice(1);
  const end = rest.findIndex((l) => l.startsWith("!"));
  return [...(end < 0 ? rest : rest.slice(0, end)).join("\n").matchAll(/^\*\s*'''\[\[([^\]|#]+)/gm)].map((m) => m[1].trim());
}

async function digimonIndex() {
  const digimon = await prisma.digimon.findMany({ select: { id: true, name: true, otherNames: true } });
  const byName = new Map<string, { id: number; name: string }>();
  for (const d of digimon) if (!byName.has(norm(d.name))) byName.set(norm(d.name), d);
  for (const d of digimon) for (const n of d.otherNames?.split(",") ?? []) if (n.trim() && !byName.has(norm(n))) byName.set(norm(n), d);
  return byName;
}

async function addEdges(slug: string, edges: { from: number; to: number }[], source: number | null) {
  const media = await prisma.media.findUniqueOrThrow({ where: { slug }, select: { id: true } });
  for (const e of edges) {
    const evolution =
      (await prisma.evolution.findFirst({ where: { fromId: e.from, toId: e.to, kind: "normal" }, select: { id: true } })) ??
      (await prisma.evolution.create({ data: { fromId: e.from, toId: e.to, kind: "normal", status: "official", sourceId: source, imported: true }, select: { id: true } }));
    await prisma.evolutionContext.upsert({
      where: { evolutionId_mediaId: { evolutionId: evolution.id, mediaId: media.id } },
      create: { evolutionId: evolution.id, mediaId: media.id, status: "media", sourceId: source },
      update: {},
    });
  }
}

async function completeTree(game: (typeof GAMES)[number], source: number | null) {
  const media = await prisma.media.findUniqueOrThrow({ where: { slug: game.media }, select: { id: true } });
  const byName = await digimonIndex();
  const contexts = await prisma.evolutionContext.findMany({ where: { mediaId: media.id }, select: { evolution: { select: { fromId: true, toId: true, from: { select: { name: true } }, to: { select: { name: true } } } } } });
  const known = new Set(contexts.map((c) => `${c.evolution.fromId}>${c.evolution.toId}`));
  const names = new Set(contexts.flatMap((c) => [c.evolution.from.name, c.evolution.to.name]));
  const edges = new Map<string, { from: number; to: number }>();
  const lost = new Set<string>();
  const seen = new Set<string>();
  for (let round = 0; round < 6; round++) {
    const todo = [...names].filter((n) => !seen.has(n));
    if (!todo.length) break;
    todo.forEach((n) => seen.add(n));
    const texts = await pages(path.join(CACHE_DIR, `${game.key}.json`), todo);
    const templateOf = (n: string) => texts[n]?.match(new RegExp(`\\{\\{([^|{}\\n]+?Game${game.template})\\s*[|}]`))?.[1].trim();
    const wanted = todo.map((n) => [n, templateOf(n)] as const).filter((x): x is readonly [string, string] => !!x[1]);
    const templates = await pages(path.join(CACHE_DIR, `${game.key}-templates.json`), wanted.map(([, t]) => `Template:${t}`));
    for (const [name, t] of wanted) {
      const from = byName.get(norm(name));
      for (const target of evolvesTo(templates[`Template:${t}`] ?? "")) {
        const to = byName.get(norm(ALIASES[target] ?? target));
        if (!from || !to) {
          lost.add(target);
          continue;
        }
        names.add(to.name);
        if (!known.has(`${from.id}>${to.id}`)) edges.set(`${from.id}>${to.id}`, { from: from.id, to: to.id });
      }
    }
  }
  if (!DRY) await addEdges(game.media, [...edges.values()], source);
  console.log(`${game.key}: ${edges.size} evoluções novas lidas dos templates do Wikimon.`);
  if (lost.size) console.log(`  Sem correspondência (${lost.size}): ${[...lost].join(", ")}`);
}

async function main() {
  const wikimon = await prisma.source.findFirst({ where: { title: "Wikimon" }, select: { id: true } });
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  for (const game of GAMES.filter((g) => !only.length || only.includes(g.key))) {
    if (game.xros) {
      await importXros(game, wikimon?.id ?? null);
      continue;
    }
    if (game.prose) {
      await importProse(game, wikimon?.id ?? null);
      continue;
    }
    if (game.template) await completeTree(game, wikimon?.id ?? null);
    const contexts = await prisma.evolutionContext.findMany({
      where: { media: { slug: game.media }, evolution: { kind: "normal" } },
      select: { id: true, evolution: { select: { from: { select: { name: true } }, to: { select: { id: true, name: true } } } } },
    });
    const targets = [...new Map(contexts.map((c) => [c.evolution.to.id, c.evolution.to.name])).values()];
    const alt = (name: string) => name.replace(/ \(([^()]+)\)$/, ": $1");
    const texts = await pages(path.join(CACHE_DIR, `${game.key}.json`), [...targets, ...targets.map(alt).filter((t) => !targets.includes(t))]);
    for (const name of targets) if (!texts[name]) texts[name] = texts[alt(name)];
    const templateOf = (name: string) => {
      const m = game.template && texts[name]?.match(new RegExp(`\\{\\{([^|{}\\n]+?Game${game.template})\\s*[|}]`));
      return m ? `Template:${m[1].trim()}` : null;
    };
    const templates = game.template ? await pages(path.join(CACHE_DIR, `${game.key}-templates.json`), targets.map(templateOf).filter((t): t is string => !!t)) : {};
    const missing: string[] = [];
    const samples: string[] = [];
    const updates = new Map<number, string>();
    for (const name of targets) {
      const template = templateOf(name);
      const body = game.template ? (template ? templates[template] : null) : texts[name] ? block(texts[name]!, game.section) : null;
      const info = body ? evolutionInfo(body) : null;
      if (!info || (!info.normal && !info.jogress)) {
        missing.push(name);
        continue;
      }
      for (const c of contexts.filter((x) => x.evolution.to.name === name)) {
        const from = norm(c.evolution.from.name);
        const pair = info.pairs.find((p) => p.names.some((n) => norm(n) === from));
        const req = pair && info.jogress ? `${info.jogress} · ${pair.label}` : info.normal ?? (info.jogress && info.pairs.length === 1 ? `${info.jogress} · ${info.pairs[0].label}` : info.jogress);
        if (req) updates.set(c.id, req);
      }
      if (samples.length < 15) samples.push(`${name}: ${info.normal ?? "-"} | jogress: ${info.jogress ?? "-"} ${info.pairs.map((p) => p.label).join(" ; ")}`);
    }
    if (!DRY) for (const [id, req] of updates) await prisma.evolutionContext.update({ where: { id }, data: { requirements: req, requirementsSourceId: wikimon?.id ?? null } });
    console.log(`${game.key}: requisitos em ${updates.size} de ${contexts.length} evoluções (${targets.length - missing.length} de ${targets.length} Digimon).`);
    if (missing.length) console.log(`  Sem requisito no Wikimon (${missing.length}): ${missing.join(", ")}`);
    if (DRY) console.log(`  Exemplos:\n    ${samples.join("\n    ")}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
