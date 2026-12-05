import { readFile } from "node:fs/promises";
import path from "node:path";
import { createPrisma } from "./client";

const prisma = createPrisma();

const FILE = path.join(__dirname, ".cache", "d-project", "guide.tsv");
const MEDIA = "digital-monster-d-project";
const SOURCE = {
  title: "Digimon D-Project — Evolution Guide (DigiKidult)",
  url: "https://docs.google.com/spreadsheets/d/1FWjNVGwpuqjQgj14EFWB6HkTaJqRKSe6x0xbiW-z2aw",
  publisher: "DigiKidult",
  kind: "community",
  notes: "Linhas e requisitos de evolução de Digital Monster: D-Project (WonderSwan Color), em planilha de jogador.",
};
const BASIS = "DigiKidult · Wikimon";
const STAGES = ["In-Training", "In-TrainingⅡ", "Rookie", "Adult", "Perfect", "Ultimate"];
const ALIASES: Record<string, string> = {
  GrandKwagamon: "Gran Kuwagamon",
  GranKuwagamon: "Gran Kuwagamon",
  "Hercules Kabuterimon": "HerakleKabuterimon",
  HerculesKabuterimon: "HerakleKabuterimon",
  MagnaAngemon: "HolyAngemon",
  Shakkuomon: "Shakkoumon",
  "Cerubimon (Evil)": "Cherubimon (Vice)",
  "Cherubimon (Black)": "Cherubimon (Vice)",
  "Cherubimon (Good)": "Cherubimon (Virtue)",
  Cherubimon: "Cherubimon (Virtue)",
  "Imperialdramon DM": "Imperialdramon: Dragon Mode",
  "Imperialdramon FM": "Imperialdramon: Fighter Mode",
  "Imperialdramon PM": "Imperialdramon (Paladin Mode)",
  Sylphimon: "Silphymon",
  Ophanimon: "Ofanimon",
  Reremon: "Relemon",
  Kyubiimon: "Kyubimon",
  Jarimon: "Jyarimon",
  Konomon: "Conomon",
  Gummimon: "Gummymon",
  Rapidmon: "Rapidmon",
  "Rapidmon (Black)": "Black Rapidmon",
  MegaGargomon: "Saint Galgomon",
  "Saint Galgomon": "SaintGalgomon",
  "MegaGargomon (Black)": "Black Saint Galgomon",
  Apockarimon: "Apocalymon",
  Konbiramon: "Kumbhiramon",
  Antiramon: "Andiramon (Deva)",
  Shinduramon: "Sinduramon",
  Wargremon: "WarGreymon",
  MetalGururumon: "MetalGarurumon",
  "Venom Vamdemon": "VenomVamdemon",
  "Gallantmon Crimson Mode": "Dukemon: Crimson Mode",
  "Beelzebumon Blast Mode": "Beelzebumon: Blast Mode",
  Magnadramon: "Holydramon",
};
const VARIANTS = new Set(["Yukimibotamon (Pink)", "Nyaromon (Blue)", "Maoumon"]);

const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");

type Row = { name: string; stage: string; req: string | null; key: string | null };

function requirement(cols: string[]) {
  const [happy, training, sick, hunger, sleep, remark] = cols;
  const num = (v: string | undefined) => v?.match(/\d+/)?.[0];
  const parts = [
    num(happy) && `Friendship ${num(happy)}+`,
    num(training) && `BP ${num(training)}+`,
    num(sick) && `Sick 0-${num(sick)}`,
    num(hunger) && `Hungry 0-${num(hunger)}`,
    num(sleep) && `Sleep Disturbance 0-${num(sleep)}`,
  ].filter((p): p is string => !!p);
  if (!parts.length) return { req: null, key: null };
  const key = parts.join(" · ");
  const extra = remark && remark !== "-" ? remark.trim() : "";
  return { req: extra ? `${key} · ${extra}` : key, key };
}

async function main() {
  const text = await readFile(FILE, "utf8");
  const lines: Row[][] = [];
  const jogress: { result: string; groups: string[][] }[] = [];
  let inJogress = false;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    if (raw.startsWith("## jogress")) {
      inJogress = true;
      continue;
    }
    if (raw.startsWith("# ")) {
      lines.push([]);
      continue;
    }
    const cols = raw.split("\t");
    if (inJogress) {
      const groups = cols[1].split("+").map((g) =>
        g
          .split("/")
          .map((n) => n.trim())
          .filter(Boolean)
          .map((n, i, all) => (/^[A-Z]{2}$/.test(n) && i > 0 ? all[i - 1].replace(/\s+[A-Z]{2}$/, ` ${n}`) : n)),
      );
      jogress.push({ result: cols[0].trim(), groups });
      continue;
    }
    const [name, stage, , ...rest] = cols;
    lines[lines.length - 1].push({ name: name.trim(), stage, ...requirement(rest) });
  }

  const media = await prisma.media.findUniqueOrThrow({ where: { slug: MEDIA }, select: { id: true } });
  const contexts = await prisma.evolutionContext.findMany({
    where: { mediaId: media.id },
    select: { id: true, sourceId: true, requirements: true, requirementsSourceId: true, evolution: { select: { id: true, fromId: true, toId: true, kind: true, sourceId: true } } },
  });
  const graph = new Set(contexts.flatMap((c) => [c.evolution.fromId, c.evolution.toId]));
  const digimon = await prisma.digimon.findMany({ select: { id: true, name: true, otherNames: true } });
  const byName = new Map<string, number>();
  const byOther = new Map<string, number[]>();
  for (const d of digimon) {
    if (!byName.has(norm(d.name))) byName.set(norm(d.name), d.id);
    for (const n of d.otherNames?.split(",") ?? []) if (n.trim()) byOther.set(norm(n), [...(byOther.get(norm(n)) ?? []), d.id]);
  }
  const unresolved = new Set<string>();
  const resolve = (raw: string) => {
    if (VARIANTS.has(raw)) return undefined;
    const name = norm(ALIASES[raw] ?? raw);
    const others = byOther.get(name) ?? [];
    const id = byName.get(name) ?? others.find((o) => graph.has(o)) ?? (others.length === 1 ? others[0] : undefined);
    if (id === undefined) unresolved.add(raw);
    return id;
  };

  const wikimon = (await prisma.source.findMany({ where: { kind: "wikimon" }, select: { id: true } })).map((s) => s.id);
  const own = await prisma.source.findFirstOrThrow({ where: { kind: "own" }, select: { id: true } });
  const found = await prisma.source.findFirst({ where: { title: SOURCE.title } });
  const source = found ? await prisma.source.update({ where: { id: found.id }, data: SOURCE }) : await prisma.source.create({ data: SOURCE });

  const byPair = new Map<string, (typeof contexts)[number][]>();
  for (const c of contexts) {
    const key = `${c.evolution.fromId}-${c.evolution.toId}`;
    byPair.set(key, [...(byPair.get(key) ?? []), c]);
  }

  let crossed = 0;
  let filled = 0;
  let edges = 0;
  let created = 0;
  const conflicts: string[] = [];
  const confirmedEdges = new Set<number>();
  const confirmedContexts = new Set<number>();

  for (const line of lines) {
    const stage = (s: string) => line.filter((r) => r.stage === s).map((r) => ({ ...r, id: resolve(r.name) }));
    for (let i = 1; i < STAGES.length; i++) {
      const before = stage(STAGES[i - 1]).filter((r) => r.id !== undefined);
      for (const row of stage(STAGES[i])) {
        if (row.id === undefined) continue;
        const targets = contexts.filter((c) => c.evolution.toId === row.id && c.evolution.kind === "normal");
        for (const c of targets) {
          const inLine = before.some((b) => b.id === c.evolution.fromId);
          const same = c.requirements?.split(" · ").slice(0, 5).join(" · ") === row.key;
          if (!row.req || (!inLine && !same)) continue;
          if (!c.requirements) {
            await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: row.req, requirementsSourceId: source.id } });
            filled++;
          } else if (same && c.requirementsSourceId !== null && wikimon.includes(c.requirementsSourceId)) {
            await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: row.req, requirementsSourceId: own.id, requirementsBasis: BASIS } });
            crossed++;
          } else if (!same) conflicts.push(`${row.name}: banco "${c.requirements}" × planilha "${row.req}"`);
        }
        if (STAGES[i] === "Ultimate") continue;
        for (const b of before) {
          const pair = byPair.get(`${b.id}-${row.id}`);
          if (pair) {
            for (const c of pair) {
              if (c.evolution.sourceId !== null && wikimon.includes(c.evolution.sourceId)) confirmedEdges.add(c.evolution.id);
              if (c.sourceId !== null && wikimon.includes(c.sourceId)) confirmedContexts.add(c.id);
            }
            continue;
          }
          const evolution =
            (await prisma.evolution.findFirst({ where: { fromId: b.id!, toId: row.id, kind: "normal" }, select: { id: true } })) ??
            (await prisma.evolution.create({ data: { fromId: b.id!, toId: row.id, kind: "normal", status: "official", sourceId: source.id, imported: true }, select: { id: true } }));
          await prisma.evolutionContext.create({
            data: { evolutionId: evolution.id, mediaId: media.id, requirements: row.req, requirementsSourceId: row.req ? source.id : null, status: "media", sourceId: source.id },
          });
          byPair.set(`${b.id}-${row.id}`, []);
          created++;
        }
      }
    }
  }

  for (const j of jogress) {
    const result = resolve(j.result);
    const groups = j.groups.map((g) => g.map((n) => ({ raw: n, id: resolve(n) })));
    if (result === undefined || groups.some((g) => g.some((n) => n.id === undefined))) continue;
    const names = new Map(digimon.map((d) => [d.id, d.name]));
    const req = `Jogress: ${groups.map((g) => g.map((n) => names.get(n.id!)).join(" / ")).join(" + ")}`;
    const partners = new Set(groups.flat().map((n) => n.id));
    for (const c of contexts.filter((x) => x.evolution.toId === result && partners.has(x.evolution.fromId) && !x.requirements)) {
      await prisma.evolutionContext.update({ where: { id: c.id }, data: { requirements: req, requirementsSourceId: source.id } });
      filled++;
    }
  }

  if (confirmedEdges.size) {
    edges = (await prisma.evolution.updateMany({ where: { id: { in: [...confirmedEdges] } }, data: { sourceId: own.id } })).count;
  }
  const ctx = confirmedContexts.size
    ? (await prisma.evolutionContext.updateMany({ where: { id: { in: [...confirmedContexts] } }, data: { sourceId: own.id, basis: BASIS } })).count
    : 0;

  console.log(`D-Project: ${crossed} requisitos iguais na planilha e no Wikimon passaram para a fonte própria.`);
  console.log(`  ${filled} requisitos novos da planilha; ${created} evoluções novas; ${edges} ligações e ${ctx} evoluções confirmadas na planilha e no Wikimon.`);
  if (conflicts.length) console.log(`  Diferenças (${conflicts.length}), mantido o que já estava:\n    ${conflicts.join("\n    ")}`);
  if (unresolved.size) console.log(`  Sem correspondência: ${[...unresolved].join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
