import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { digimonLookup } from "./import-tamerdex";

const prisma = createPrisma();

const API = "https://wikimon.net/api.php";
const CACHE = path.join(__dirname, ".cache", "wikimon", "vpet-evo.json");
const BASIS = "Wikimon";
const DRY = process.argv.includes("--dry");
const TITLES: Record<string, string[]> = {
  "D-Cyber Version 1.0": ["d-cyber-version-1-0"],
  "D-Cyber Version 2.0": ["d-cyber-version-2-0"],
  "D-Cyber Ultimate": ["d-cyber-ultimate"],
  "Digivice iC 10X": ["digivice-ic-10x"],
  "Digivice iC 20X": ["digivice-ic-20x"],
  "Digivice Burst Toy": ["digivice-burst-toy"],
};
const STAGES: Record<string, string> = { child: "Child", adult: "Adult", perfect: "Perfect", ultimate: "Ultimate" };
const ALIASES: Record<string, string> = { Matadrmon: "Matadormon", "Minotaurmon (Adult)": "Minotaurmon", "Minotarumon (Adult)": "Minotaurmon", "Flare Lizarmon": "Flare Lizamon", "Red Vagimon": "Red Vegimon", Acturusmon: "Arcturusmon" };

const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
const deviceKey = (s: string) => norm(s.replace(/\bVer\.\s*/g, "Ver"));

async function download() {
  try {
    return JSON.parse(await readFile(CACHE, "utf8")) as [string, string][];
  } catch {}
  const pages: [string, string][] = [];
  let next: Record<string, string> | undefined = {};
  while (next) {
    const qs = new URLSearchParams({ action: "query", generator: "embeddedin", geititle: "Template:VPetEvo", geilimit: "50", prop: "revisions", rvprop: "content", rvslots: "main", format: "json", formatversion: "2", ...next });
    const res = await fetch(`${API}?${qs}`, { headers: { "User-Agent": "digimon-database-importer" } });
    if (!res.ok) throw new Error(`Wikimon: HTTP ${res.status}`);
    const json = await res.json();
    for (const p of json.query?.pages ?? []) if (p.revisions) pages.push([p.title, p.revisions[0].slots.main.content]);
    next = json.continue;
    if (next) await new Promise((r) => setTimeout(r, 1000));
  }
  await mkdir(path.dirname(CACHE), { recursive: true });
  await writeFile(CACHE, JSON.stringify(pages));
  return pages;
}

const plain = (s: string) =>
  s
    .replace(/<br\s*\/?>\s*''\(NOTE:[\s\S]*?\)''/gi, "")
    .replace(/''\(NOTE:[\s\S]*?\)''/gi, "")
    .replace(/''+/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\{\{[^|}]*\|([^}|]*)[^}]*\}\}/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const LABELS: [RegExp, string][] = [
  [/^care mistakes?$|^calls?$/i, "Care mistakes"],
  [/^train(?:ings?)?$/i, "Training"],
  [/^sleep disturbances?$/i, "Sleep disturbances"],
  [/^overfeeds?$/i, "Overfeed"],
  [/^penalties$/i, "Penalties"],
  [/^battles?$/i, "Battles"],
  [/^insect plants$/i, "Insect/Plants"],
  [/^cho-energy$/i, "CHO-Energy"],
  [/^d-poison$/i, "D-Poison"],
  [/^metal rise$/i, "Metal Rise"],
  [/^win (?:ratio|rate)$/i, "Win ratio"],
];
const label = (s: string) => LABELS.find(([re]) => re.test(s.trim()))?.[1] ?? s.trim().charAt(0).toUpperCase() + s.trim().slice(1);

// "-2" e "2-" querem dizer até 2, "+3" e "3+" querem dizer 3 ou mais.
function amount(raw: string) {
  const s = raw.replace(/\s/g, "").replace("~", "-");
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^\+(\d+)(%?)$/)) || (m = s.match(/^(\d+)(%?)\+$/))) return `${m[1]}${m[2]}+`;
  if ((m = s.match(/^-(\d+)(%?)$/)) || (m = s.match(/^(\d+)(%?)-$/))) return m[1] === "0" ? "0" : `≤ ${m[1]}${m[2]}`;
  return /^\d+(?:-\d+)?%?$/.test(s) ? s : null;
}

const WORDS: Record<string, string> = { no: "0", zero: "0", one: "1", once: "1", two: "2", twice: "2", three: "3", four: "4", five: "5" };
const KEEP = "\u0001";
const FALLBACK = "When no other requirement is met";

// Frases que o Wikimon escreve de um jeito diferente em cada aparelho.
function tidy(raw: string) {
  return raw
    .replace(/\bPerfect Conditions(?: met)?/gi, "Battles 20+, Win ratio 80%+, Event Communication 30+")
    .replace(/\bFulfill Master Condition\b/gi, "Master Condition")
    .replace(/\bPerfect Level Requirements\b/gi, "Perfect-level condition")
    .replace(/^(?:when you do not fulfill|default\b|fulfill neither of).*$/i, FALLBACK)
    .replace(/^with no conditions$/i, "No conditions")
    .replace(/\b(?:X[- ]?type|A type) is Ar(?:tificial)?\b(?: \(artificial\))?/gi, "Artificial type")
    .replace(/Care Mistakes, 1-4$/, "Care Mistakes, 1-4 Effort")
    .replace(/\bUncconected\b/g, "Unconnected")
    .replace(/\bAdul\b/g, "Adult")
    .replace(/\b(Adult|Perfect) Digimon\b/g, "$1")
    .replace(/\bver\. (?=\d)/gi, "Ver.")
    .replace(/["“”]/g, "")
    .replace(/\(\?+\)|\?{2,}/g, "")
    .replace(/Good chance of evolution if its? the (\w+) generation or more/i, "Better chance from the $1 generation")
    .replace(/\bProtein \+/g, "Protein+")
    .replace(/\bFeed one Master Tag\b/, "Feed a Master Tag")
    .replace(/^Feed three or more Master Tag and feed one or more XX\. Afterwards,?\s*battle/i, "Master Tag 3+, XX 1+, Battle")
    .replace(/^If it wins/i, "Win")
    .replace(/^Afterwards,?\s*/i, "")
    .replace(/(?:,| and|\.) (?:it|[A-Z][\w ()-]*?) will evolve\b/g, "")
    .replace(/\bTaking a lot of ([A-Za-z/, ]+?)(?: digisoul)?(?=\.?$|, ?\+?\d)/gi, (_, list: string) => `Mostly ${list.split(/\s*,\s*|\s+\/\s*|\/\s+/).join(`${KEEP} `)} DigiSoul`)
    .replace(/^Recruit .+$/i, (x) => x.replace(/,/g, KEEP))
    .replace(/^.*\bof each of\b.*$|^.*,\s+and .*$/i, (x) => (/^jogress|care mistakes/i.test(x) ? x : x.replace(/,/g, KEEP)))
    .trim();
}

const NUM = String.raw`[+-]?\d+(?:\s*[-~]\s*\d+)?%?[+-]?`;
function condition(raw: string): string[] {
  const text = raw
    .replaceAll(KEEP, ",")
    .replace(/^[\s:.]+|[.,:;\s]+$/g, "")
    .replace(/^Feed (?:an? )?(?=.*\b(?:times?|twice|xN|x\d+)\b)/i, "")
    .replace(/\b(?:no|zero|one|once|two|twice|three|four|five)\b(?= (?:or|care|calls|times?)\b)/gi, (w) => WORDS[w.toLowerCase()])
    .replace(/\b(\d+)-times?\b/g, "$1 times")
    .trim();
  if (!text || text === "-") return [];
  const wait = text.match(/^Wait (?:about |for )?(\d+|one|two) (minute|hour)s?$/i);
  if (wait) return [`Wait ${WORDS[wait[1].toLowerCase()] ?? wait[1]} ${wait[2].toLowerCase() === "hour" ? "h" : "min"}`];
  const time = text.match(/^Train in (morning|noon|afternoon|night)$/i)?.[1].toLowerCase();
  if (time) return [time === "noon" || time === "night" ? `Train at ${time}` : `Train in the ${time}`];
  const less = text.match(/^(\d+) or (?:less|fewer) (.+)$/i) ?? text.match(/^(\d+)- (.+)$/);
  if (less) return [`${label(less[2])} ${less[1] === "0" ? "0" : `≤ ${less[1]}`}`];
  const more = text.match(/^(\d+) or more (?:of )?(.+)$/i) ?? text.match(/^(\d+) (.+?) or more$/i);
  if (more && !/^times/i.test(more[2])) return [`${label(more[2])} ${more[1]}+`];
  const times = text.match(/^(.+?) (?:x\s*)?(\d+)(?: times?)? or (more|less)(?: times?)?( each)?$/i) ?? text.match(/^(.+?) x(\d+)$/i);
  if (times) return [`${label(times[1])} ${times[3] === "less" ? "≤ " : ""}${times[2]}${times[3] === "more" ? "+" : ""}${times[4] ?? ""}`];
  const ratio = text.match(/^Over (\d+)% Win Ratio$/i) ?? text.match(/^Win Ratio (?:of )?(\d+)% or (?:more|higher)$/i);
  if (ratio) return [`Win ratio ${ratio[1]}%+`];
  let m: RegExpMatchArray | null;
  if ((m = text.match(/^Fight (\d+)\+ battles with a victory ratio (\d+)% or more$/i))) return [`Battles ${m[1]}+`, `Win ratio ${m[2]}%+`];
  if ((m = text.match(/^(\d+)% (?:or more |or higher )?Win Ratio(?: or (?:more|higher))?$/i))) return [`Win ratio ${m[1]}%+`];
  if ((m = text.match(new RegExp(`^(${NUM}) ([A-Za-z][A-Za-z ]*?)(?: times)?$`)))) {
    const n = amount(m[1]);
    if (n && !/^(?:or|and)\b|minutes|hours|during/i.test(m[2])) return [`${label(m[2])} ${n}`];
  }
  if ((m = text.match(new RegExp(`^([A-Za-z][A-Za-z/ -]*?) (${NUM})(?: times)?$`)))) {
    const n = amount(m[2]);
    if (n) return [`${label(m[1])} ${n}`];
  }
  return [text.charAt(0).toUpperCase() + text.slice(1)];
}

const requirement = (raw: string) =>
  tidy(raw)
    .split(/\s+OR\s+/)
    .map((alt) => alt.split(/,\s+|\.\s+(?=\S)/).flatMap(condition).join(" · "))
    .filter(Boolean)
    .join(" / ");

const bare = (s: string) => norm(s.replace(/\(\d\.\d[^)]*\)/g, ""));
const splitNames = (s: string) => s.replace(/^From /, "").split(/\/(?![^(]*\))|,\s+(?=[A-Z])/).map((n) => n.trim()).filter(Boolean);

type Rule = { target: string; sources: string[]; stage?: string; jogress: boolean; req: string };

function rules(text: string) {
  const out: Rule[] = [];
  for (const block of text.split("{{VPetEvo\n").slice(1)) {
    const target = block.match(/^\s*\|\s*n\s*=\s*(.+?)\s*$/m)?.[1];
    if (!target) continue;
    let head: { sources: string[]; stage?: string; extra: string[] } | null = null;
    let bullets: string[] = [];
    const flush = () => {
      // No Digivice iC cada linha é um caminho completo. Nos outros aparelhos as linhas se somam.
      const paths = bullets.length > 1 && bullets.every((b) => /^Reliab/i.test(b));
      if (head && bullets.length) out.push({ target, sources: head.sources, stage: head.stage, jogress: false, req: paths ? bullets.map((b) => [...head!.extra, b].join(" · ")).join(" / ") : [...head.extra, ...bullets].join(" · ") });
      bullets = [];
    };
    for (const [, raw] of block.matchAll(/^\s*\|\s*e\d+\s*=\s*(.+?)\s*$/gm)) {
      if (/^\*/.test(raw)) {
        const req = requirement(plain(raw.replace(/^\*+\s*/, "").replace(/\((?:Random evolution)[^)]*\)/i, "")));
        if (req) bullets.push(req);
        continue;
      }
      flush();
      head = null;
      const line = plain(raw);
      const jog = line.match(/^JOGRESS:?\s*(.+)$/i);
      if (jog) {
        const mons = jog[1].split(/\s+\+\s+/).map((s) => s.replace(/\((?![^)]*(?:Antibody|Virus|Black|Adult|Perfect|Ultimate))[^)]*\)/g, "").trim()).filter(Boolean);
        // "A will become X and B will become Y": cada um vira um Digimon diferente.
        const split = raw.replace(/''+|\[\[|\]\]/g, "").match(/NOTE:\s*(.+?) will become (.+?) and (.+?) will become (.+?)\)/i);
        const becomes = split ? [[split[1], split[2]], [split[3], split[4]]].find(([, t]) => bare(t) === bare(target))?.[0] : undefined;
        if (split && !becomes) continue;
        if (mons.length === 2) for (const [a, b] of [mons, [mons[1], mons[0]]]) if (!becomes || bare(a) === bare(becomes)) out.push({ target, sources: splitNames(a), jogress: true, req: `Jogress with ${b}` });
        continue;
      }
      const at = (line.match(/^[^:]+: (?:[A-Z][\w ]*)?(?:Mode|Ouryuken)[^:]*(?=:)/)?.[0].length ?? line.indexOf(":"));
      if (at < 0) continue;
      const extra: string[] = [];
      const from = line.slice(0, at).replace(/\s*\(((?:Connection|Unconnected) \d+|Level \d+[+-]?)\)/g, (_, x: string) => (extra.push(...condition(x)), ""));
      const stage = from.match(/^(?:From )?(?:All )?(Child|Adult|Perfect|Ultimate) Digimon$/i)?.[1].toLowerCase();
      head = { sources: stage ? [] : splitNames(from), stage, extra };
      const req = requirement(line.slice(at + 1).trim());
      if (req) out.push({ target, sources: head.sources, stage, jogress: /^Jogress\b/i.test(req), req: req.split(" / ").map((r) => [...extra, r].join(" · ")).join(" / ") });
      else continue;
      head = null;
    }
    flush();
  }
  return out;
}

async function main() {
  const pages = await download();
  const { lookup, nameById } = await digimonLookup(prisma);
  const media = await prisma.media.findMany({ where: { kind: "vpet" }, select: { id: true, slug: true, name: true } });
  // Sai como compilação da equipe, com o crédito do Wikimon na base, como a licença dele pede (CC BY-SA 3.0).
  const source = (await prisma.source.findFirstOrThrow({ where: { kind: "own" }, select: { id: true } })).id;
  const find = (raw: string) => {
    const clean = raw.replace(/\s*\(\d\.\d(?:\/\d\.\d)*\)/g, "").trim();
    return lookup(ALIASES[clean] ?? clean);
  };
  // O parceiro do Jogress aparece com o nome usado no site.
  const partner = (req: string) =>
    req.replace(/Jogress with (?!an? )([^·]+?)(?= \/ | ·|$)/g, (_, names: string) => `Jogress with ${names.split(" or ").map((n) => { const [, base, tail = ""] = n.match(/^(.+?)( \((?!X-Antibody|Virus|Black)[^)]*\))?$/)!; const id = find(base); return `${(id && nameById.get(id)) ?? base}${tail}`; }).join(" or ")}`);
  const levels = new Map((await prisma.digimon.findMany({ select: { id: true, stage: { select: { order: true } } } })).map((d) => [d.id, d.stage?.order]));
  // Evolução nova que volta de estágio é erro de digitação na página.
  const backwards = (from: number, to: number) => (levels.get(to) ?? 99) < (levels.get(from) ?? 0);
  let total = 0;
  let added = 0;
  const unused: string[] = [];
  for (const [title, text] of pages.sort(([a], [b]) => a.localeCompare(b))) {
    const all = rules(text);
    const own = media.filter((m) => TITLES[title]?.includes(m.slug) || deviceKey(m.name) === deviceKey(title) || norm(m.slug) === norm(title));
    if (!own.length) {
      unused.push(title);
      continue;
    }
    for (const m of own) {
      const contexts = await prisma.evolutionContext.findMany({
        where: { mediaId: m.id },
        select: { id: true, requirements: true, requirementsSourceId: true, requirementsBasis: true, evolution: { select: { fromId: true, toId: true, kind: true, from: { select: { name: true, stage: { select: { name: true, nameEn: true, nameJp: true, slug: true } } } }, to: { select: { name: true } } } } },
      });
      const found = new Map<number, Set<string>>();
      const lost = new Set<string>();
      const absent = new Set<string>();
      const missing = new Map<string, { from: number; to: number; jogress: boolean; reqs: Set<string> }>();
      for (const r of all) {
        const to = find(r.target);
        if (!to) {
          lost.add(r.target);
          continue;
        }
        const into = contexts.filter((c) => c.evolution.toId === to);
        for (const s of r.stage ? [null] : r.sources) {
          const from = s === null ? null : find(s);
          if (s !== null && !from) {
            lost.add(s);
            continue;
          }
          let hits = into.filter((c) => (from ? c.evolution.fromId === from : [c.evolution.from.stage?.slug, c.evolution.from.stage?.nameEn, c.evolution.from.stage?.nameJp].some((x) => x && norm(x) === norm(STAGES[r.stage!]))));
          if (hits.length > 1 && from) {
            const exact = hits.filter((c) => (c.evolution.kind === "jogress") === r.jogress);
            if (exact.length) hits = exact;
          }
          if (!hits.length && from && from !== to && !backwards(from, to) && norm(nameById.get(from)!) === norm(s!.replace(/\s*\(\d\.\d.*\)/, "")) && norm(nameById.get(to)!) === norm(r.target.replace(/\s*\(\d\.\d.*\)/, ""))) {
            const key = `${from}>${to}`;
            const edge = missing.get(key) ?? { from, to, jogress: r.jogress, reqs: new Set<string>() };
            edge.jogress &&= r.jogress;
            edge.reqs.add(partner(r.req));
            missing.set(key, edge);
          } else if (!hits.length) absent.add(`${s ?? r.stage} > ${r.target}`);
          for (const c of hits) found.set(c.id, (found.get(c.id) ?? new Set()).add(partner(r.req)));
        }
      }
      const fresh = [...found].filter(([id]) => {
        const c = contexts.find((x) => x.id === id)!;
        return !c.requirements || (c.requirementsSourceId === source && c.requirementsBasis === BASIS);
      });
      total += fresh.length;
      if (!DRY) await prisma.$transaction(fresh.map(([id, reqs]) => prisma.evolutionContext.update({ where: { id }, data: { requirements: [...reqs].join(" / "), requirementsSourceId: source, requirementsBasis: BASIS } })));
      added += missing.size;
      if (!DRY)
        for (const e of missing.values()) {
          const pair = await prisma.evolution.findMany({ where: { fromId: e.from, toId: e.to }, select: { id: true, kind: true } });
          const evolution = pair.find((x) => x.kind === "normal") ?? pair[0] ?? (await prisma.evolution.create({ data: { fromId: e.from, toId: e.to, kind: "normal", status: "official", sourceId: source, imported: true }, select: { id: true } }));
          await prisma.evolutionContext.create({ data: { evolutionId: evolution.id, mediaId: m.id, status: "media", sourceId: source, basis: BASIS, requirements: [...e.reqs].join(" / "), requirementsSourceId: source, requirementsBasis: BASIS } });
        }
      if (process.argv.includes("--show")) for (const e of missing.values()) console.log(`    NOVA ${nameById.get(e.from)} > ${nameById.get(e.to)} [novo]: ${[...e.reqs].join(" / ")}`);
      console.log(`${m.slug}: ${fresh.length} de ${contexts.length}, ${missing.size} novas${absent.size ? ` | sem evolução no site (${absent.size}): ${[...absent].slice(0, 4).join(", ")}` : ""}${lost.size ? ` | nome não achado: ${[...lost].slice(0, 6).join(", ")}` : ""}`);
      if (process.argv.includes("--show")) for (const [id, reqs] of fresh) { const c = contexts.find((x) => x.id === id)!; console.log(`    ${c.evolution.from.name} > ${c.evolution.to.name} [${c.evolution.kind}]: ${[...reqs].join(" / ")}`); }
    }
  }
  console.log(`\nRequisitos em ${total} evoluções de V-Pets e ${added} evoluções novas.`);
  if (unused.length) console.log(`Aparelhos sem página no site: ${unused.join(", ")}`);
}

main().finally(() => prisma.$disconnect());
