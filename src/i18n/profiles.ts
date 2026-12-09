import "server-only";
import type { Locale } from "./config";
import pt from "./content/profiles.pt.json";
import ja from "./content/profiles.ja.json";

const DICTS: Partial<Record<Locale, Record<string, string>>> = { pt, ja };

export function translatedProfile(slug: string, locale: Locale): string | null {
  return DICTS[locale]?.[slug] ?? null;
}
