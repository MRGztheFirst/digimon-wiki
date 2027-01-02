import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALES, LOCALE_INFO, isLocale, localizePath, type Locale } from "@/i18n/config";
import { ROUTE_GAMES } from "@/lib/evolution-route";
import { TEAM_GAMES, gameByCode, gameCode } from "@/lib/game-stats";
import { MOVED_DIGIMON, MOVED_TYPES } from "@/lib/moved";
import { hasLine, linkedIn, pageExists } from "@/lib/page-exists";

const SITE = "https://www.digimondb.com";

function absolute(path: string, locale: Locale) {
  const local = localizePath(path, locale);
  return `${SITE}${local === "/" ? "" : local}`;
}

function linkHeader(path: string, locale: Locale) {
  const alternates = LOCALES.map((l) => `<${absolute(path, l)}>; rel="alternate"; hreflang="${LOCALE_INFO[l].htmlLang}"`);
  return [`<${absolute(path, locale)}>; rel="canonical"`, ...alternates, `<${absolute(path, DEFAULT_LOCALE)}>; rel="alternate"; hreflang="x-default"`].join(", ");
}

function splitPath(path: string) {
  try {
    return path.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
}

const own = (map: Record<string, string>, slug: string) => (Object.hasOwn(map, slug) ? map[slug] : undefined);

function movedPath([section, ...rest]: string[]) {
  const clean = rest.map((s) => s.replace(/\{(slug|code)\}/g, ""));
  if (section === "rota" && clean.some((s, i) => s !== rest[i])) {
    const [game, from, to] = clean;
    return ["/rota", game, from || (to ? "-" : ""), to].filter(Boolean).join("/");
  }
  if (section === "time" && clean.some((s, i) => s !== rest[i])) return ["/time", ...clean].filter(Boolean).join("/");
  if (rest.length !== 1) return null;
  const target = section === "digimon" || section === "linhas" ? own(MOVED_DIGIMON, rest[0]) : section === "tipos" ? own(MOVED_TYPES, rest[0]) : undefined;
  return target ? `/${section}/${target}` : null;
}

async function canonicalPath(path: string, [section, slug, from, to]: string[]) {
  if (section === "time") {
    const game = gameByCode(TEAM_GAMES, slug) ?? TEAM_GAMES[0];
    return game === TEAM_GAMES[0] ? "/time" : `/time/${gameCode(game.key)}`;
  }
  if (section === "linhas" && slug && !(await hasLine(slug).catch(() => true))) return `/digimon/${encodeURIComponent(slug)}`;
  const game = section === "rota" && slug ? gameByCode(ROUTE_GAMES, slug) : undefined;
  if (!game) return path;
  const base = `/rota/${gameCode(game.key)}`;
  const a = from && from !== "-" ? from : null;
  const b = to && to !== "-" ? to : null;
  if (!a && !b) return base;
  const own = `${base}/${a ? encodeURIComponent(a) : "-"}${b ? `/${encodeURIComponent(b)}` : ""}`;
  try {
    const checks = a && b ? [linkedIn(a, game.media, "any"), linkedIn(b, game.media, "any")] : [a ? linkedIn(a, game.media, "from") : linkedIn(b!, game.media, "to")];
    return (await Promise.all(checks)).every(Boolean) ? own : base;
  } catch {
    return own;
  }
}

async function isMissing(parts: string[], q: URLSearchParams) {
  try {
    return !(await pageExists(parts, q));
  } catch (e) {
    console.error("[proxy] falha ao conferir a página", e);
    return false;
  }
}

function legacyShareLink(path: string, q: URLSearchParams) {
  const seg = (s: string) => `/${encodeURIComponent(s)}`;
  if (path === "/rota" && (q.has("jogo") || q.has("de") || q.has("para"))) {
    const from = q.get("de");
    const to = q.get("para");
    const r = Number(q.get("r")) || 0;
    return `/rota/${gameCode(q.get("jogo") ?? "time-stranger")}${from || to ? seg(from ?? "-") : ""}${to ? seg(to) : ""}${r ? `?r=${r}` : ""}`;
  }
  return null;
}

export async function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const first = url.pathname.split("/")[1] ?? "";

  if (first === DEFAULT_LOCALE) {
    url.pathname = url.pathname.slice(first.length + 1) || "/";
    return NextResponse.redirect(url, 308);
  }

  const prefixed = isLocale(first);
  const locale: Locale = prefixed ? first : DEFAULT_LOCALE;
  const path = prefixed ? url.pathname.slice(first.length + 1) || "/" : url.pathname;

  const parts = splitPath(path);
  if (!parts) return new NextResponse(null, { status: 400 });

  const moved = legacyShareLink(path, url.searchParams) ?? movedPath(parts);
  if (moved) return NextResponse.redirect(new URL(localizePath(moved, locale), req.url), 308);

  if (await isMissing(parts, url.searchParams)) {
    url.pathname = `/${locale}/nao-encontrada/pagina`;
    return NextResponse.rewrite(url);
  }

  let res: NextResponse;
  if (prefixed) {
    res = NextResponse.next();
  } else {
    url.pathname = `/${DEFAULT_LOCALE}${path === "/" ? "" : path}`;
    res = NextResponse.rewrite(url);
  }
  res.headers.set("Link", linkHeader(await canonicalPath(path, parts), locale));
  return res;
}

export const config = {
  matcher: ["/((?!api/|_next/|_vercel/|.*\\.).*)"],
};
