import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, localeFromAcceptLanguage, makeTranslate, type Locale, type Messages } from "./config";
import { uiMessages } from "./messages";
import { translateImported } from "./imported";
import { translateAttack } from "./attacks";
import { translateDw1 } from "@/lib/dw1";
import contentEn from "./content/en.json";
import contentJa from "./content/ja.json";

const contentMessages: Record<Locale, Messages | undefined> = { pt: undefined, en: contentEn, ja: contentJa };

const requestLocale = cache((): { current: Locale | null } => ({ current: null }));

export function setRequestLocale(value: string) {
  if (isLocale(value)) requestLocale().current = value;
}

export async function localeFromParams(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  setRequestLocale(isLocale(lang) ? lang : DEFAULT_LOCALE);
  return lang;
}

export const getLocale = cache(async (): Promise<Locale> => {
  const fixed = requestLocale().current;
  if (fixed) return fixed;
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  return localeFromAcceptLanguage((await headers()).get("accept-language")) ?? DEFAULT_LOCALE;
});

type Named = { name: string; nameJp?: string | null };
type DigimonNamed = { name: string; nameJp: string | null };

export function i18nFor(locale: Locale) {
  const t = makeTranslate(uiMessages[locale], contentMessages[locale]);
  const td = <T extends string | null | undefined>(v: T): T => {
    if (!v) return v;
    const out = t(v);
    if (out !== v) return out as T;
    const dw1 = translateDw1(v, locale);
    if (dw1 !== v) return dw1 as T;
    const attack = translateAttack(v, locale);
    return (attack !== v ? attack : translateImported(v, locale)) as T;
  };
  const ln = (e: Named) => (locale === "ja" && e.nameJp ? e.nameJp : t(e.name));
  const dn = (d: DigimonNamed) => (locale === "ja" && d.nameJp ? d.nameJp : d.name);
  const dnAlt = (d: DigimonNamed) => (locale !== "ja" ? d.nameJp : d.nameJp && d.nameJp !== d.name ? d.name : null);
  const num = (n: number) => n.toLocaleString(locale === "pt" ? "pt-BR" : locale);
  return { locale, t, td, ln, dn, dnAlt, num };
}

export const getI18n = cache(async () => i18nFor(await getLocale()));
