import type { Metadata } from "next";
import { TaxonomyIndexPage } from "@/components/taxonomy-pages";
import { TAXONOMIES, YEAR_BASIS_PARAM, yearBasis } from "@/lib/taxonomy";
import { getI18n, localeFromParams } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t(TAXONOMIES.anos.title) };
}

export default async function Page({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await localeFromParams(params);
  const sp = await searchParams;
  return <TaxonomyIndexPage kind="anos" basis={yearBasis(sp[YEAR_BASIS_PARAM])} />;
}
