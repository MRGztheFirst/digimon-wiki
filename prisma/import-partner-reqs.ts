import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";
import { MEDIA_FILE, WIKIMON_DIR, type MediaCache } from "./fetch-wikimon";
import { digimonLookup } from "./import-tamerdex";

// Completa os requisitos que as tabelas dos aparelhos não trazem: o parceiro de Jogress citado nas listas de
// evolução de cada Digimon e as regras descritas na página de cada aparelho ou jogo. Lê só o que já está em cache.
const prisma = createPrisma();
const BASIS = "Wikimon";
const DRY = process.argv.includes("--dry");
const SHOW = process.argv.find((a) => a.startsWith("--show="))?.slice(7);

const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
const PEN20 = "digimon-pendulum-ver-20th";
const XROS = new Set(["digimon-xros-loader-toy", "digimon-fusion-loader-toy", "digimon-mini-shoutmon-red", "digimon-mini-dark-knightmon-black", "digimon-mini-greymon-blue"]);
const JOGRESS = /pendulum|vital-bracelet|^d-3|^digital-monster-(?:color|ver)|^digivice|brave-tamer|tag-tamers|d1-tamers|re-digitize/;
// Páginas de atributo e nível que já dizem de qual aparelho é o parceiro.
const TYPED: [RegExp, string[]][] = [
  [/^Digimon Pendulum Color Attributes and Levels#(\w+) (\w+)/i, ["digimon-pendulum-color"]],
  [/^Digital Monster Vital Bracelet Attributes and Levels#(\w+) (\w+)/i, ["vital-bracelet-digital-monster"]],
  [/^Digimon Pendulum Z Attributes and Levels#(\w+) (\w+)/i, ["digimon-pendulum-z"]],
  [/^Digimon Pendulum Z II Attributes and Levels#(\w+) (\w+)/i, ["digimon-pendulum-z-ii"]],
];
// O site chama os estágios pelos nomes ocidentais.
const STAGE_SLUGS: Record<string, string[]> = { "Baby I": ["em-treinamento-1"], "Baby II": ["em-treinamento-2"], Child: ["novato"], Adult: ["campeao"], Perfect: ["perfeito"], Ultimate: ["mega"] };
// Só conta como requisito o que o jogador usa no aparelho. Brasões, tamers e tipos de evolução ficam de fora.
const ITEM = /Digimental|Spirit of|^X-Antibody$|ZERO-ARMS/;
const STAGE_ORDER = ["Child", "Adult", "Perfect", "Ultimate"];

const aOrAn = (s: string) => (/^[AEIOU]/.test(s) ? "an" : "a");
const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`);

type Alt = { mons: string[]; items: string[]; media: Set<string>; typed?: string };

async function main() {
  const { pages, nameById, lookup } = await digimonLookup(prisma);
  if (!pages) throw new Error('Cache do Wikimon não encontrado. Rode "npm run db:fetch-wikimon" antes.');
  const mediaCache = JSON.parse(await readFile(MEDIA_FILE, "utf8")) as MediaCache;
  const extra = JSON.parse(await readFile(path.join(WIKIMON_DIR, "partner-pages.json"), "utf8")) as { query: { pages: { title: string; revisions?: { slots: { main: { content: string } } }[] }[] } };
  const page = (title: string) => extra.query.pages.find((p) => p.title === title)?.revisions?.[0].slots.main.content ?? "";
  const source = (await prisma.source.findFirstOrThrow({ where: { kind: "own" }, select: { id: true } })).id;

  const media = await prisma.media.findMany({ where: { kind: { in: ["vpet", "game"] } }, select: { id: true, slug: true, name: true, kind: true } });
  const slugByName = new Map(media.map((m) => [norm(m.name), m.slug]));
  const mediaOf = (title: string, label = "") => {
    const info = mediaCache[title] ?? mediaCache[title.split("#")[0]];
    for (const t of [info?.title, title.split("#")[0], label.replace(/'+/g, "")]) if (t && slugByName.has(norm(t))) return slugByName.get(norm(t))!;
    return "?";
  };
  const contexts = await prisma.evolutionContext.findMany({
    where: { media: { kind: { in: ["vpet", "game"] } } },
    select: { id: true, requirements: true, requirementsSourceId: true, requirementsBasis: true, media: { select: { slug: true } }, evolution: { select: { fromId: true, toId: true, kind: true, from: { select: { name: true, stage: { select: { slug: true } } } }, to: { select: { name: true, stage: { select: { slug: true } } } } } } },
  });
  const has = new Set(contexts.map((c) => `${c.media.slug}:${c.evolution.fromId}>${c.evolution.toId}`));
  const site = (raw: string) => {
    const id = lookup(raw);
    return id ? nameById.get(id)! : null;
  };

  const found = new Map<string, Map<"from" | "to", Set<string>>>();
  const put = (slug: string, from: number, to: number, dir: "from" | "to", req: string) => {
    const key = `${slug}:${from}>${to}`;
    const e = found.get(key) ?? new Map<"from" | "to", Set<string>>();
    e.set(dir, (e.get(dir) ?? new Set()).add(req));
    found.set(key, e);
  };
  const maybe: { slug: string; from: number; to: number; alt: Alt }[] = [];
  const phrase = (slug: string, alts: Alt[]) => {
    const verb = XROS.has(slug) ? "DigiXros with" : JOGRESS.test(slug) ? "Jogress with" : "With";
    const out: string[] = [];
    const singles = [...new Set(alts.filter((a) => a.mons.length === 1 && !a.items.length).map((a) => a.mons[0]))];
    if (singles.length) out.push(`${verb} ${listed(singles)}`);
    const typed = [...new Set(alts.filter((a) => a.typed).map((a) => a.typed!))];
    for (const stage of STAGE_ORDER) {
      const kinds = typed.filter((t) => t.endsWith(` ${stage}`)).map((t) => t.split(" ")[0]);
      if (kinds.length) out.push(`${verb} ${aOrAn(kinds[0])} ${listed(kinds)} ${stage}`);
    }
    for (const a of alts) if (a.mons.length > 1 || a.items.length) out.push([a.mons.length ? `${verb} ${a.mons.join(" + ")}` : "", ...a.items].filter(Boolean).join(" · "));
    return [...new Set(out)];
  };

  const alone = new Set<string>();

  // 1) Listas "Evolves From / Evolves To" de cada Digimon.
  for (const [title, text] of Object.entries(pages.pages)) {
    const self = lookup(title);
    if (!self) continue;
    const defs = new Map<string, string>();
    for (const m of text.matchAll(/<ref\s+name\s*=\s*"?([^">\/]+?)"?\s*>([\s\S]*?)<\/ref>/g)) if (!defs.has(m[1].trim())) defs.set(m[1].trim(), m[2]);
    const cited = (content: string) => {
      const l = content.match(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/);
      return `⟦${l ? mediaOf(l[1].trim(), l[2]) : "?"}⟧`;
    };
    for (const [heading, dir] of [["Evolves From", "from"], ["Evolves To", "to"]] as const) {
      const body = text.match(new RegExp(`\\n==\\s*${heading}\\s*==\\s*\\n([\\s\\S]*?)(?=\\n==[^=]|$)`))?.[1] ?? "";
      for (const raw of body.split("\n")) {
        if (!raw.startsWith("*") || !/\(with/.test(raw)) continue;
        let line = raw
          .replace(/<!--.*?-->/g, "")
          .replace(/<ref\s+name\s*=\s*"?([^">\/]+?)"?\s*\/>/g, (_, n: string) => cited(defs.get(n.trim()) ?? ""))
          .replace(/<ref[^>\/]*>([\s\S]*?)<\/ref>/g, (_, c: string) => cited(c))
          .replace(/\{\{rf[ce]\|[^{}]*\}\}/g, "⟦?⟧");
        line = line.replace(/\{\{ref\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}/g, (_, c: string) => cited(c));
        for (let i = 0; i < 4; i++) line = line.replace(/\{\{[^{}]*\}\}/g, "");
        line = line.replace(/'{2,}/g, "").replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, t: string, l?: string) => `⟨${t}|${l ?? t}⟩`);
        const other = line.match(/^\*+\s*⟨([^|⟩]+)\|/);
        const open = line.indexOf("(with");
        if (!other || open < 0 || /#/.test(other[1]) || /^:?Category/.test(other[1])) continue;
        const otherId = lookup(other[1].trim());
        if (!otherId || otherId === self) continue;
        let depth = 0;
        let close = -1;
        let inside = false;
        for (let i = open; i < line.length; i++) {
          if (line[i] === "⟨") inside = true;
          else if (line[i] === "⟩") inside = false;
          else if (!inside && line[i] === "(") depth++;
          else if (!inside && line[i] === ")" && --depth === 0) {
            close = i;
            break;
          }
        }
        if (close < 0) continue;
        const slugs = (s: string) => [...s.matchAll(/⟦([^⟧]+)⟧/g)].map((m) => m[1]);
        const head = new Set(slugs(line.slice(0, open)));
        const tail = new Set(slugs(line.slice(close)));
        const group = line.slice(open + 1, close);
        const optional = /^with\s+(?:or|our)\s+without/.test(group);
        const alts: Alt[] = [];
        const inner = group.replace(/^with\s+(?:(?:or|our)\s+without\s*)?/, "");
        const hasOr = /\bor\b/.test(inner.replace(/⟨[^⟩]*⟩/g, ""));
        for (const piece of inner.split(/,?\s+or\s+(?![^⟨]*⟩)|,?\s*\bor\s+(?=with\b)/)) {
          const combo = !hasOr || /\band\b/.test(piece.replace(/⟨[^⟩]*⟩/g, ""));
          for (const part of combo ? [piece] : piece.split(/,\s*(?![^⟨]*⟩)/)) {
            const links = [...part.matchAll(/⟨([^|⟩]+)\|([^⟩]*)⟩/g)];
            const typed = links.map((l) => TYPED.find(([re]) => re.test(l[1]))).find(Boolean);
            if (typed) {
              for (const l of links) {
                const m = l[1].match(typed[0]);
                if (m && STAGE_ORDER.includes(m[2])) alts.push({ mons: [], items: [], typed: `${m[1]} ${m[2]}`, media: new Set(typed[1]) });
              }
              continue;
            }
            const z = part.match(/an? ((?:Vaccine|Data|Virus|Free)(?: or (?:Vaccine|Data|Virus|Free))*) Attribute (Adult|Perfect|Ultimate) Digimon from the ⟨(Digimon Pendulum Z[^|]*)\|/);
            if (z) {
              alts.push({ mons: [], items: [], typed: `${z[1]} ${z[2]}`, media: new Set([mediaOf(z[3])]) });
              continue;
            }
            if (!links.length || /Jogress Evolution|Category:|#(?!Warp|Burst|Blast|Death)/.test(links.map((l) => l[1]).join(" "))) continue;
            const alt: Alt = { mons: [], items: [], media: new Set(slugs(part)) };
            for (const l of links) {
              const mon = site(l[1].trim());
              if (mon) alt.mons.push(mon);
              else alt.items.push(l[2].trim().replace(/^the /, ""));
            }
            if (alt.items.every((i) => ITEM.test(i))) alts.push(alt);
          }
        }
        // "Vaccine or Data Attribute" é partido pelo "or" acima, então lê a frase inteira.
        for (const m of inner.matchAll(/an? ((?:Vaccine|Data|Virus|Free)) or (Vaccine|Data|Virus|Free) Attribute (Adult|Perfect|Ultimate) Digimon from the ⟨(Digimon Pendulum Z[^|]*)\|/g)) for (const k of [m[1], m[2]]) alts.push({ mons: [], items: [], typed: `${k} ${m[3]}`, media: new Set([mediaOf(m[4])]) });
        const [from, to] = dir === "from" ? [otherId, self] : [self, otherId];
        const all = new Set([...tail, ...alts.flatMap((a) => [...a.media])].filter((m) => m !== "?"));
        const named = alts.filter((a) => !a.typed && !a.media.size);
        if (head.has(PEN20)) alone.add(`${from}>${to}`);
        for (const slug of all) {
          if (slug === PEN20 || !has.has(`${slug}:${from}>${to}`)) continue;
          const mine = alts.filter((a) => a.media.has(slug));
          if (tail.has(slug) && named.length) {
            // Com várias obras na mesma linha só vale o parceiro que também evolui assim naquela obra.
            const sure = tail.size === 1 && !alts.some((a) => a.media.size && !a.media.has(slug));
            const proven = named.filter((a) => a.mons.length && !a.items.length && a.mons.every((n) => has.has(`${slug}:${lookup(n)}>${to}`)));
            if (sure) mine.push(...named);
            else if (!optional || head.size) {
              if (named.length === 1 && !optional) mine.push(...named);
              else for (const a of proven) maybe.push({ slug, from, to, alt: a });
            }
          }
          if (!mine.length) continue;
          const reqs = phrase(slug, mine);
          for (const r of reqs) put(slug, from, to, dir, r);
          if (optional && (head.has(slug) || !head.size)) put(slug, from, to, dir, JOGRESS.test(slug) ? "Without Jogress" : "Without a partner");
        }
      }
    }
  }

  // Nas linhas com várias obras, os dois Digimon precisam citar um ao outro.
  const cites = new Set(maybe.flatMap((m) => m.alt.mons.map((n) => `${m.slug}:${m.to}:${m.from}:${lookup(n)}`)));
  const mutual = new Map<string, { slug: string; from: number; to: number; alts: Alt[] }>();
  for (const m of maybe) {
    const key = `${m.slug}:${m.from}>${m.to}`;
    if (found.has(key) || !m.alt.mons.every((n) => cites.has(`${m.slug}:${m.to}:${lookup(n)}:${m.from}`))) continue;
    const e = mutual.get(key) ?? { slug: m.slug, from: m.from, to: m.to, alts: [] };
    e.alts.push(m.alt);
    mutual.set(key, e);
  }
  for (const m of mutual.values()) for (const req of phrase(m.slug, m.alts)) put(m.slug, m.from, m.to, "from", req);

  // 2) Tabela de Jogress do Pendulum Ver.20th: cada alvo lista quem evolui e com quem.
  const pairs = new Map<string, Set<string>>();
  let target: string | null = null;
  for (const line of page("Digimon Pendulum Ver.20th/Jogress Evolution").split("\n")) {
    const h = line.match(/^=+\s*\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*=+\s*$/);
    if (h) target = h[1].trim();
    else if (/^=/.test(line)) target = null;
    const m = target && line.match(/^\*\s*'''\[\[([^\]|]+)[^\]]*\]\]'''\s*\(with (.+)\)\s*$/);
    if (!m) continue;
    const to = lookup(target!);
    const a = lookup(m[1].trim());
    if (!to || !a) continue;
    for (const l of m[2].matchAll(/\[\[([^\]|]+)/g)) {
      const b = lookup(l[1].trim());
      if (!b) continue;
      for (const [x, y] of [[a, b], [b, a]]) pairs.set(`${x}>${to}`, (pairs.get(`${x}>${to}`) ?? new Set()).add(nameById.get(y)!));
    }
  }
  for (const [edge, mons] of pairs) {
    const [from, to] = edge.split(">").map(Number);
    if (has.has(`${PEN20}:${edge}`)) put(PEN20, from, to, "from", `Jogress with ${listed([...mons].sort())}${alone.has(edge) ? " / Without Jogress" : ""}`);
  }

  // 3) Regras escritas na página do aparelho ou do jogo.
  const fixed = new Map<string, string>();
  const rule = (slug: string, from: string, to: string, req: string) => {
    const [a, b] = [lookup(from), lookup(to)];
    if (!a || !b) throw new Error(`Nome não encontrado: ${from} > ${to}`);
    fixed.set(`${slug}:${a}>${b}`, req);
  };
  const works = JSON.parse(await readFile(path.join(WIKIMON_DIR, "device-pages.json"), "utf8")) as Record<string, string>;
  for (const [title, slug] of [["D-3 Version 1", "d-3-version-1"], ["D-3 Version 2", "d-3-version-2"], ["D-3 Version 3", "d-3-version-3"], ["D-3 Ver.15th", "d-3-ver-15th"]]) {
    const line: string[] = [];
    for (const raw of (works[title] ?? "").split("\n")) {
      const m = raw.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/<[^>]+>|'''/g, "").match(/^(\*+)\s*([^:(]+?)\s*(?:\((?:Child|Adult)\))?\s*:\s*(?:\(([^)]*)\))?/);
      if (!m) continue;
      const level = m[1].length;
      line.length = level - 1;
      line[level - 1] = m[2].trim();
      const from = line[level - 2];
      if (level < 2 || !/^(?:Jogress|Digimental|Get the)/.test(m[3] ?? "") || !from || from === m[2].trim()) continue;
      const a = lookup(from);
      const b = lookup(m[2].trim());
      if (!a || !b) continue;
      const jog = m[3].match(/^Jogress (.+?) (?:with|and) (.+?) (?:in|on) the (.+)$/i);
      const partner = jog ? [jog[1], jog[2]].map((n) => site(n.trim())).find((n) => n && n !== nameById.get(a)) : null;
      const swan = jog && /Swan/.test(jog[3]);
      const req = jog ? `Jogress with ${partner}${swan ? " (Tag Tamers or D1 Tamers)" : ""}` : m[3].replace(/Faith/g, "Sincerity").replace(/^Get the (Digimentals of) (.+), and (.+)$/, "$1 $2 and $3");
      fixed.set(`${slug}:${a}>${b}`, req);
      if (jog && partner) fixed.set(`${slug}:${lookup(partner)}>${b}`, `Jogress with ${nameById.get(a)}${swan ? ` (${title})` : ""}`);
    }
  }
  const byTarget = (slug: string, rules: Partial<Record<string, string>>) => {
    for (const c of contexts.filter((x) => x.media.slug === slug)) {
      const s = c.evolution.to.stage;
      const req = Object.entries(rules).find(([k]) => STAGE_SLUGS[k]?.includes(s?.slug ?? ""))?.[1] ?? rules["*"];
      const key = `${slug}:${c.evolution.fromId}>${c.evolution.toId}`;
      if (req && !fixed.has(key)) fixed.set(key, req);
    }
  };
  const ANALYZER = "Connect to the Digimon Analyzer";
  for (const s of ["digivice-version-1", "digivice-version-2"]) byTarget(s, { Adult: `Battles won 10+ / ${ANALYZER}`, Perfect: "Battles won 15+ · Total wins 25+" });

  const VC = "digivice-ver-complete";
  const DARK = "Lose 2 battles after unlocking Omegamon";
  for (const [a, b] of [["Greymon", "Skull Greymon"], ["Agumon", "Black War Greymon"], ["Garurumon", "Were Garurumon (Black)"], ["Gabumon", "Metal Garurumon (Black)"]]) rule(VC, a, b, DARK);
  for (const a of ["War Greymon", "Metal Garurumon"]) rule(VC, a, "Omegamon", "Agumon and Gabumon with 55 total wins each");
  rule(VC, "Omegamon", "Omegamon (Merciful Mode)", "Beat Ofanimon: Falldown Mode with Omegamon");
  rule(VC, "Agumon", "Agumon -Yuki no Kizuna-", "Beat Eosmon (Perfect) with Omegamon");
  rule(VC, "Gabumon", "Gabumon -Yujo no Kizuna-", "Beat Eosmon (Perfect) with Omegamon");
  byTarget(VC, { Adult: `Battles won 10+ / ${ANALYZER}`, Perfect: "Battles won 15+ · Total wins 25+", Ultimate: "Total wins 40+" });

  const DT = "digivice-toy";
  for (const a of ["Agumon", "Gabumon"]) rule(DT, a, "Omegamon", `Battles won 20+ · Jogress with ${a === "Agumon" ? "Gabumon" : "Agumon"}`);
  for (const a of ["Agumon", "Gabumon"]) rule(DT, a, "Omegamon Alter-S", `Clear Area 12 · Jogress with ${a === "Agumon" ? "Gabumon" : "Agumon"}`);
  for (const [a, b] of [["Tailmon", "Holydramon"], ["Agumon", "Blitz Greymon"], ["Gabumon", "Cres Garurumon"]]) rule(DT, a, b, "Clear Area 12 · Every partner at maximum wins · Beat Millenniumon 10 times");
  rule(DT, "Patamon", "Pegasmon", "Lose to Dark Knightmon in Area 9 (Level 4)");
  byTarget(DT, { Adult: "Battles won 10+", Perfect: "Battles won 15+", Ultimate: "Battles won 20+" });

  const DA = "d-ark-version-2-0";
  rule(DA, "Renamon", "Kyubimon", "Battles won 10+ · Losses ≤ 2");
  rule(DA, "Renamon", "Youkomon", "Battles won 10+ · Losses 3+ / Feed an Evoluter");
  rule(DA, "Kyubimon", "Taomon", "Battles won 15+ · Digimon in the notes 15+");
  rule(DA, "Youkomon", "Doumon", "Battles won 15+ · Digimon in the notes ≤ 14");
  rule(DA, "Taomon", "Sakuyamon", "Battles won 20+ · Win ratio ≤ 79%");
  rule(DA, "Doumon", "Kuzuhamon", "Battles won 20+ · Win ratio 80%+");
  rule(DA, "Guilmon", "Growmon", "Battles won 10+");
  rule(DA, "Growmon", "Megalo Growmon", "Battles won 15+");
  rule(DA, "Megalo Growmon", "Dukemon", "Battles won 20+");
  byTarget(DA, { Adult: "Battles won 10+", Perfect: "Battles won 15+", Ultimate: "Battles won 20+" });

  const D3C = "d-3-25th-color-evolution";
  for (const [a, b, c] of [["V-mon", "Fladramon", "Courage"], ["V-mon", "Lighdramon", "Friendship"], ["V-mon", "Magnamon", "Miracles"], ["Hawkmon", "Holsmon", "Love"], ["Hawkmon", "Shurimon", "Purity"], ["Armadimon", "Digmon", "Knowledge"], ["Armadimon", "Submarimon", "Sincerity"], ["Tailmon", "Nefertimon", "Light"], ["Patamon", "Pegasmon", "Hope"], ["Terriermon", "Rapidmon Armor", "Fate"]]) rule(D3C, a, b, `Digimental of ${c}`);
  rule(D3C, "Imperialdramon: Fighter Mode", "Imperialdramon (Paladin Mode)", "Omega Blade");

  const BT = "digimon-tamers-brave-tamer";
  for (const [a, b, c] of [["Dukemon", "Dukemon: Crimson Mode", "Sakuyamon or Saint Galgomon"], ["Sakuyamon", "Dukemon: Crimson Mode", "Dukemon"], ["Saint Galgomon", "Dukemon: Crimson Mode", "Dukemon"], ["War Greymon", "Omegamon", "Metal Garurumon"], ["Gran Kuwagamon", "Imperialdramon (Paladin Mode)", "Imperialdramon: Dragon Mode"], ["Imperialdramon: Dragon Mode", "Imperialdramon (Paladin Mode)", "Gran Kuwagamon"]]) rule(BT, a, b, `Jogress with ${c.split(" or ").map((n) => site(n)).join(" or ")}`);

  rule("digital-monster-x-ver-3", "Diablomon (X-Antibody)", "Ogudomon (X-Antibody)", "Data of the Seven Great Demon Lords (X-Antibody)");

  for (const slug of ["digimon-adventure-anode-tamer", "digimon-adventure-cathode-tamer"]) for (const [a, b] of [["Otamamon", "Gekomon"], ["Numemon", "Sukamon"], ["Bakemon", "Soulmon"]]) rule(slug, a, b, "Trade it at the Penmon Trading House");

  const COLOR = "digimon-pendulum-color";
  const overnight = "Evolves overnight after enough training";
  for (const [a, b] of [["Apollomon", "Apollomon: Whispered"], ["Ceresmon", "Ceresmon Medium"], ["Minervamon", "Mervamon"]]) if (lookup(a) && lookup(b)) rule(COLOR, a, b, overnight);

  // Regras gerais: valem para toda evolução do aparelho que não tenha uma regra própria.
  const general: Record<string, Partial<Record<string, string>>> = {
    "digivice-25th-color-evolution": { Adult: "Fill the 5 Bond bars by winning battles", Perfect: "Fill the 5 Bond bars by winning battles", Ultimate: "Fill the 5 Bond bars by winning battles" },
    "digital-monster-ver-s-digimon-tamers": { Perfect: "Battles 15+ · Better chance with a higher win ratio" },
    "digimon-crusader": { "*": "Maximum level · Digimon and Evolution Data asked by the evolution · Bits" },
    "digimon-fortune": { "*": "Maximum level · Evolution Synthesis with the required cards · Evolution Energy" },
    "digimon-adventure-game": { Adult: "SP 5 in battle", Perfect: "SP 15 in battle", Ultimate: "SP 30 in battle" },
    "digimon-alysion": { "*": "Wait 24 h" },
    "digimon-encounter": { "*": "Full energy in battle" },
    "digimon-racing": { "*": "Energy meter with 2 full bars" },
    "digimon-tamers-battle-evolution": { "*": "Full evolution gauge" },
    "digimon-adventure-02-tag-tamers": { "*": "Enough Jogress Points" },
    "digimon-adventure-02-d1-tamers": { "*": "Enough Jogress Points" },
    "d-ark-toy": { "*": "Win enough battles" },
    "digimon-park": { "*": "Talk to it and play the mini games" },
  };
  const byRule = new Map<string, string>();
  for (const [slug, rules] of Object.entries(general))
    for (const c of contexts.filter((x) => x.media.slug === slug)) {
      const s = c.evolution.to.stage;
      const req = Object.entries(rules).find(([k]) => STAGE_SLUGS[k]?.includes(s?.slug ?? ""))?.[1] ?? rules["*"];
      if (req) byRule.set(`${slug}:${c.evolution.fromId}>${c.evolution.toId}`, req);
    }
  // No Vital Bracelet o tempo depende do estágio em que o Digimon está.
  const TIME: Record<string, number> = { "Baby I": 1, "Baby II": 3, Child: 16, Adult: 24, Perfect: 24, Ultimate: 24 };
  for (const c of contexts.filter((x) => x.media.slug === "vital-bracelet-digital-monster")) {
    const s = c.evolution.from.stage;
    const h = Object.entries(TIME).find(([k]) => STAGE_SLUGS[k]?.includes(s?.slug ?? ""))?.[1];
    if (h) byRule.set(`${c.media.slug}:${c.evolution.fromId}>${c.evolution.toId}`, `Wait ${h} h · Exercise goals of the Dim Card`);
  }

  const updates: { id: number; req: string; slug: string; name: string }[] = [];
  for (const c of contexts) {
    const key = `${c.media.slug}:${c.evolution.fromId}>${c.evolution.toId}`;
    if (!TARGETS.has(c.media.slug) || (c.requirements && !(c.requirementsSourceId === source && c.requirementsBasis === BASIS))) continue;
    const line = found.get(key)?.get("from") ?? found.get(key)?.get("to");
    let req = fixed.get(key) ?? (line ? [...line].sort((a, b) => Number(/^Without/.test(a)) - Number(/^Without/.test(b))).join(" / ") : undefined);
    const base = byRule.get(key);
    if (base && req && !fixed.has(key)) req = req.replace(/(?:^| \/ )Without Jogress$/, "") === req && c.media.slug !== "vital-bracelet-digital-monster" ? `${req} · ${base}` : req.replace(/Without Jogress$/, base);
    req ??= base;
    if (req && req !== "Without Jogress" && req !== "Without a partner") updates.push({ id: c.id, req, slug: c.media.slug, name: `${c.evolution.from.name} > ${c.evolution.to.name}` });
  }
  const missing = [...fixed].filter(([k]) => !has.has(k));
  let created = 0;
  for (const [key, req] of missing) {
    const [slug, edge] = key.split(":");
    const [fromId, toId] = edge.split(">").map(Number);
    const evolution = (await prisma.evolution.findMany({ where: { fromId, toId }, select: { id: true, kind: true } })).sort((a, b) => Number(b.kind === "normal") - Number(a.kind === "normal"))[0];
    if (!evolution) {
      console.log(`  sem evolução no site: ${slug} ${nameById.get(fromId)} > ${nameById.get(toId)}`);
      continue;
    }
    created++;
    if (!DRY) await prisma.evolutionContext.create({ data: { evolutionId: evolution.id, mediaId: media.find((m) => m.slug === slug)!.id, status: "media", sourceId: source, basis: BASIS, requirements: req, requirementsSourceId: source, requirementsBasis: BASIS } });
  }
  if (!DRY) for (let i = 0; i < updates.length; i += 400) await prisma.$transaction(updates.slice(i, i + 400).map((u) => prisma.evolutionContext.update({ where: { id: u.id }, data: { requirements: u.req, requirementsSourceId: source, requirementsBasis: BASIS } })));
  const total = new Map<string, number>();
  for (const c of contexts) total.set(c.media.slug, (total.get(c.media.slug) ?? 0) + 1);
  for (const slug of [...new Set(updates.map((u) => u.slug))].sort()) {
    const u = updates.filter((x) => x.slug === slug);
    console.log(`${slug}: ${u.length} de ${total.get(slug)}`);
    if (SHOW === "all" || SHOW === slug) for (const x of SHOW === "all" ? u.slice(0, 5) : u) console.log(`    ${x.name}: ${x.req.slice(0, 260)}`);
  }
  console.log(`\nRequisitos em ${updates.length} evoluções e ${created} evoluções novas por aparelho.`);
}

const TARGETS = new Set<string>();
async function targets() {
  const list = JSON.parse(await readFile(path.join(WIKIMON_DIR, "device-pages.json"), "utf8")) as Record<string, string>;
  const names = new Set(Object.keys(list).map(norm));
  for (const m of await prisma.media.findMany({ select: { slug: true, name: true } })) if (names.has(norm(m.name))) TARGETS.add(m.slug);
}

const cached = ["partner-pages.json", "device-pages.json"].every((f) => existsSync(path.join(WIKIMON_DIR, f)));

(cached ? targets().then(main) : Promise.resolve(console.log("Sem as páginas dos aparelhos em cache; nada a importar.")))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
