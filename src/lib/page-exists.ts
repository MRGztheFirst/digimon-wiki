import { db } from "./db";
import { ROUTE_GAMES } from "./evolution-route";
import { gameByCode } from "./game-stats";

const find = (slug: string) => ({ where: { slug }, select: { id: true } });
const digimon = (slug: string) => db.digimon.findUnique(find(slug));

const LOOKUP: Record<string, (slug: string) => Promise<unknown>> = {
  digimon,
  linhas: digimon,
  universos: (slug) => db.media.findUnique(find(slug)),
  tipos: (slug) => db.digimonType.findUnique(find(slug)),
  familias: (slug) => db.family.findUnique(find(slug)),
  grupos: (slug) => db.group.findUnique(find(slug)),
  estagios: (slug) => db.stage.findUnique(find(slug)),
  atributos: (slug) => db.attribute.findUnique(find(slug)),
};

const RESERVED = new Set(["/digimon/aleatorio", "/universos/comparar"]);

export async function pageExists(parts: string[], q: URLSearchParams) {
  const [section, slug, ...rest] = parts;
  if (!slug || RESERVED.has(`/${section}/${slug}`)) return true;
  if (section === "rota") {
    if (!gameByCode(ROUTE_GAMES, slug) || rest.length > 2) return false;
    const mons = [...new Set(rest.filter((s) => s !== "-"))];
    return (await Promise.all(mons.map(digimon))).every(Boolean);
  }
  if (rest.length) return true;
  if (section === "anos") {
    const year = Number(slug);
    if (!Number.isInteger(year)) return false;
    const where = q.get("criterio") === "reference-book" ? { drbYear: year } : { firstYear: year };
    return !!(await db.digimon.findFirst({ where, select: { id: true } }));
  }
  return LOOKUP[section] ? !!(await LOOKUP[section](slug)) : true;
}
