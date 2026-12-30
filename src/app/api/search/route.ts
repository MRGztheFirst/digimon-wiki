import { NextResponse } from "next/server";
import { quickSearch } from "@/lib/queries";
import { getI18n, i18nFor } from "@/i18n/server";
import { isLocale } from "@/i18n/config";
import { termSearch } from "@/lib/term-search";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").slice(0, 80);
  const limit = Math.max(1, Math.min(Number(searchParams.get("limit") ?? 8) || 8, 25));
  const lang = searchParams.get("lang");
  const i18n = isLocale(lang) ? i18nFor(lang) : await getI18n();
  const { t, dn, dnAlt } = i18n;
  const [rows, terms] = await Promise.all([quickSearch(q, limit), searchParams.get("all") === "1" ? termSearch(q, i18n) : []]);
  const results = rows.map((r) => ({
    ...r,
    name: dn(r),
    nameJp: dnAlt(r),
    stage: r.stage && { ...r.stage, name: t(r.stage.name) },
    attribute: r.attribute && { ...r.attribute, name: t(r.attribute.name) },
  }));
  return NextResponse.json(
    { results, terms },
    isLocale(lang) ? { headers: { "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800" } } : undefined,
  );
}
