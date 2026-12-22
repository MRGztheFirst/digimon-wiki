import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALES, LOCALE_INFO, isLocale, localizePath, type Locale } from "@/i18n/config";
import { gameCode } from "@/lib/game-stats";

const SITE = "https://www.digimondb.com";

const MERGED: Record<string, string> = {
  "minotaurmon-adult": "minotaurmon",
  "atlur-kabuterimon-red": "atlurkabuterimon",
  gaagamon: "cawcamon",
};

function absolute(path: string, locale: Locale) {
  const local = localizePath(path, locale);
  return `${SITE}${local === "/" ? "" : local}`;
}

function linkHeader(path: string, locale: Locale) {
  const alternates = LOCALES.map((l) => `<${absolute(path, l)}>; rel="alternate"; hreflang="${LOCALE_INFO[l].htmlLang}"`);
  return [`<${absolute(path, locale)}>; rel="canonical"`, ...alternates, `<${absolute(path, DEFAULT_LOCALE)}>; rel="alternate"; hreflang="x-default"`].join(", ");
}

function legacyShareLink(path: string, q: URLSearchParams) {
  const seg = (s: string) => `/${encodeURIComponent(s)}`;
  if (path === "/rota" && (q.has("jogo") || q.has("de") || q.has("para"))) {
    const from = q.get("de");
    const to = q.get("para");
    const r = Number(q.get("r")) || 0;
    return `/rota/${gameCode(q.get("jogo") ?? "time-stranger")}${from || to ? seg(from ?? "-") : ""}${to ? seg(to) : ""}${r ? `?r=${r}` : ""}`;
  }
  const merged = path.match(/^\/(digimon|linhas)\/([^/]+)$/);
  if (merged && MERGED[merged[2]]) return `/${merged[1]}/${MERGED[merged[2]]}`;
  return null;
}

export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const first = url.pathname.split("/")[1] ?? "";

  if (first === DEFAULT_LOCALE) {
    url.pathname = url.pathname.slice(first.length + 1) || "/";
    return NextResponse.redirect(url, 308);
  }

  const prefixed = isLocale(first);
  const locale: Locale = prefixed ? first : DEFAULT_LOCALE;
  const path = prefixed ? url.pathname.slice(first.length + 1) || "/" : url.pathname;

  const moved = legacyShareLink(path, url.searchParams);
  if (moved) return NextResponse.redirect(new URL(localizePath(moved, locale), req.url), 308);

  let res: NextResponse;
  if (prefixed) {
    res = NextResponse.next();
  } else {
    url.pathname = `/${DEFAULT_LOCALE}${path === "/" ? "" : path}`;
    res = NextResponse.rewrite(url);
  }
  res.headers.set("Link", linkHeader(path, locale));
  return res;
}

export const config = {
  matcher: ["/((?!api/|_next/|_vercel/|.*\\.).*)"],
};
