import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { DEFAULT_LOCALE, LOCALES, isLocale } from "@/i18n/config";
import { i18nFor } from "@/i18n/server";

export const dynamic = "force-static";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { t, ln } = i18nFor(isLocale(lang) ? lang : DEFAULT_LOCALE);
  const rows = await db.digimon.findMany({
    where: { imageUrl: { startsWith: "/art/" }, stageId: { not: null }, attributeId: { not: null } },
    select: {
      slug: true,
      name: true,
      nameJp: true,
      imageUrl: true,
      firstYear: true,
      stage: { select: { id: true, name: true, nameJp: true, order: true, color: true } },
      attribute: { select: { id: true, name: true, color: true } },
      types: { select: { type: { select: { id: true, name: true, nameJp: true } } } },
      families: { select: { family: { select: { id: true, name: true, nameJp: true, abbr: true, color: true } } } },
    },
    orderBy: { number: "asc" },
  });

  const stages: Record<number, [string, number, string]> = {};
  const attributes: Record<number, [string, string]> = {};
  const types: Record<number, string> = {};
  const families: Record<number, [string, string, string]> = {};
  const digimon = rows.map((d) => {
    stages[d.stage!.id] = [ln(d.stage!), d.stage!.order, d.stage!.color];
    attributes[d.attribute!.id] = [t(d.attribute!.name).split(" (")[0], d.attribute!.color];
    d.types.forEach(({ type }) => (types[type.id] = ln(type)));
    d.families.forEach(({ family }) => (families[family.id] = [ln(family), family.abbr ?? ln(family), family.color]));
    return [
      d.slug,
      d.name,
      d.nameJp,
      d.imageUrl,
      d.stage!.id,
      d.attribute!.id,
      d.types.map(({ type }) => type.id),
      d.families.map(({ family }) => family.id),
      d.firstYear,
    ];
  });

  return NextResponse.json({ stages, attributes, types, families, digimon });
}
