import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, localeFromAcceptLanguage } from "@/i18n/config";

const SITE = "https://www.digimondb.com";

export function proxy(req: NextRequest) {
  const cookie = req.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(cookie) ? cookie : localeFromAcceptLanguage(req.headers.get("accept-language")) ?? DEFAULT_LOCALE;
  const url = req.nextUrl.clone();
  const path = url.pathname === "/" ? "" : url.pathname;
  url.pathname = `/${locale}${path}`;
  const res = NextResponse.rewrite(url);
  res.headers.set("Link", `<${SITE}${path}>; rel="canonical"`);
  return res;
}

export const config = {
  matcher: ["/((?!api/|_next/|_vercel/|.*\\.).*)"],
};
