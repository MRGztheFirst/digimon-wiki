import "server-only";
import type { Locale } from "./config";
import pt from "./content/profiles.pt.json";

const DICTS: Partial<Record<Locale, Record<string, string>>> = { pt };

export function translatedProfile(slug: string, locale: Locale): string | null {
  return DICTS[locale]?.[slug] ?? null;
}
