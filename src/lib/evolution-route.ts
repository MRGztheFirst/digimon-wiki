import { db } from "@/lib/db";

export const ROUTE_GAMES = [
  { key: "time-stranger", media: "digimon-story-time-stranger", short: "Time Stranger", name: "Digimon Story: Time Stranger" },
  { key: "cyber-sleuth", media: "digimon-story-cyber-sleuth", short: "Cyber Sleuth", name: "Digimon Story: Cyber Sleuth" },
  { key: "hackers-memory", media: "digimon-story-hackers-memory", short: "Hacker's Memory", name: "Digimon Story: Cyber Sleuth – Hacker's Memory" },
  { key: "next-order", media: "digimon-world-next-order", short: "Next Order", name: "Digimon World: Next Order" },
  { key: "sunburst-moonlight", media: "digimon-story-sunburst-moonlight", short: "Sunburst & Moonlight", name: "Digimon Story: Sunburst & Moonlight" },
  { key: "super-xros-wars", media: "digimon-story-super-xros-wars", short: "Super Xros Wars", name: "Digimon Story: Super Xros Wars" },
  { key: "lost-evolution", media: "digimon-story-lost-evolution", short: "Lost Evolution", name: "Digimon Story: Lost Evolution" },
  { key: "digimon-story", media: "digimon-story", short: "Digimon Story", name: "Digimon Story" },
  { key: "digimon-masters", media: "digimon-masters-online", short: "Digimon Masters", name: "Digimon Masters Online" },
  { key: "digimon-rpg", media: "digimon-rpg", short: "Digimon RPG", name: "Digimon RPG" },
  { key: "digimon-world-3", media: "digimon-world-3-the-door-of-a-new-adventure", short: "Digimon World 3", name: "Digimon World 3" },
];

export const ROUTE_TARGETS: Record<string, string[]> = {
  "time-stranger": [
    "mojyamon", "tailmon", "angemon", "devimon", "garurumon", "numemon",
    "magnamon", "metalgreymon", "andromon", "angewomon", "omegamon", "venusmon",
    "lilithmon", "jesmon", "mastemon", "valdurmon", "wargreymon", "gankoomon",
    "cherubimon-vice", "dukemon", "metalgarurumon", "beelzebumon", "apollomon", "plutomon",
    "alphamon", "ouryumon", "pinocchimon", "examon", "barbamon", "agnimon",
  ],
};

export const ROUTE_PRESETS: [string, string][] = [
  ["agumon", "omegamon"], ["guilmon", "dukemon"], ["patamon", "seraphimon"], ["tailmon", "ophanimon"],
  ["renamon", "sakuyamon"], ["impmon", "beelzebumon"], ["v-mon", "imperialdramon-fighter-mode"], ["gabumon", "metalgarurumon"],
];

export async function loadRouteEdges(media: string): Promise<RouteEdge[]> {
  const contexts = await db.evolutionContext.findMany({
    where: { media: { slug: media } },
    select: { requirements: true, requirementsBasis: true, requirementsSource: { select: { title: true } }, evolution: { select: { fromId: true, toId: true, kind: true, partners: { select: { digimonId: true } } } } },
  });
  return contexts.map(({ requirements, requirementsBasis, requirementsSource, evolution: e }) => ({ from: e.fromId, to: e.toId, kind: e.kind, partners: e.partners.map((p) => p.digimonId), req: requirements, src: requirements ? requirementsSource?.title ?? null : null, basis: requirements ? requirementsBasis : null }));
}

export type RouteEdge = { from: number; to: number; kind: string; partners: number[]; req: string | null; src?: string | null; basis?: string | null };
export type RouteStep = { from: number; to: number; dir: "up" | "down"; kind: string; partners: number[]; req: string | null };

export function findStarts(edges: RouteEdge[], goal: number) {
  const back = new Map<number, number[]>();
  for (const e of edges) back.set(e.to, [...(back.get(e.to) ?? []), e.from]);
  const dist = new Map([[goal, 0]]);
  const queue = [goal];
  for (let i = 0; i < queue.length; i++) {
    for (const from of back.get(queue[i]) ?? []) {
      if (dist.has(from)) continue;
      dist.set(from, dist.get(queue[i])! + 1);
      queue.push(from);
    }
  }
  dist.delete(goal);
  return dist;
}

export const findReach = (edges: RouteEdge[], start: number) => findStarts(edges.map((e) => ({ ...e, from: e.to, to: e.from })), start);

export function findRoutes(edges: RouteEdge[], start: number, goal: number, limit = 4): RouteStep[][] {
  if (start === goal) return [];
  const next = new Map<number, RouteStep[]>();
  const add = (s: RouteStep) => next.set(s.from, [...(next.get(s.from) ?? []), s]);
  for (const e of edges) {
    add({ from: e.from, to: e.to, dir: "up", kind: e.kind, partners: e.partners, req: e.req });
    add({ from: e.to, to: e.from, dir: "down", kind: e.kind, partners: [], req: null });
  }

  const dist = new Map([[start, 0]]);
  const prev = new Map<number, RouteStep[]>();
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i];
    const d = dist.get(at)!;
    if (dist.has(goal) && d >= dist.get(goal)!) break;
    for (const s of next.get(at) ?? []) {
      if (!dist.has(s.to)) {
        dist.set(s.to, d + 1);
        queue.push(s.to);
      }
      if (dist.get(s.to) === d + 1) prev.set(s.to, [...(prev.get(s.to) ?? []), s]);
    }
  }
  if (!dist.has(goal)) return [];

  const found: RouteStep[][] = [];
  const walk = (at: number, tail: RouteStep[]) => {
    if (found.length >= 200) return;
    if (at === start) return void found.push(tail);
    for (const s of prev.get(at) ?? []) walk(s.from, [s, ...tail]);
  };
  walk(goal, []);

  const downs = (r: RouteStep[]) => r.filter((s) => s.dir === "down").length;
  return found.sort((a, b) => downs(a) - downs(b)).slice(0, limit);
}
