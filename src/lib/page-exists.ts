import { db } from "./db";
import { editorEnabled } from "./editor";
import { ROUTE_GAMES } from "./evolution-route";
import { TEAM_GAMES, gameByCode } from "./game-stats";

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
  // O layout do painel já recusa, mas a página era montada antes e ia junto na resposta.
  if (section === "admin") return editorEnabled();
  if (!slug || RESERVED.has(`/${section}/${slug}`)) return true;
  if (section === "rota") {
    if (!gameByCode(ROUTE_GAMES, slug) || rest.length > 2) return false;
    const mons = [...new Set(rest.filter((s) => s !== "-"))];
    return (await Promise.all(mons.map(digimon))).every(Boolean);
  }
  if (section === "time") return !!gameByCode(TEAM_GAMES, slug);
  if (rest.length) return true;
  if (section === "anos") {
    const year = Number(slug);
    if (!Number.isInteger(year)) return false;
    const where = q.get("criterio") === "reference-book" ? { drbYear: year } : { firstYear: year };
    return !!(await db.digimon.findFirst({ where, select: { id: true } }));
  }
  return LOOKUP[section] ? !!(await LOOKUP[section](slug)) : true;
}

// Rotas com Digimon que não está no jogo não têm conteúdo próprio, então não valem como página principal.
export async function linkedIn(slug: string, media: string, side: "from" | "to" | "any") {
  const mon = { slug };
  const where = side === "any" ? { OR: [{ from: mon }, { to: mon }] } : { [side]: mon };
  return !!(await db.evolution.findFirst({ where: { ...where, contexts: { some: { media: { slug: media } } } }, select: { id: true } }));
}

// Digimon sem nenhuma evolução: a página de linha fica vazia, e a principal é a ficha dele.
export async function hasLine(slug: string) {
  return !!(await db.evolution.findFirst({ where: { OR: [{ from: { slug } }, { to: { slug } }] }, select: { id: true } }));
}
