import type { Metadata } from "next";
import { TaxonomyTermPage } from "@/components/taxonomy-pages";
import { getTaxonomyTerm, TAXONOMIES, YEAR_BASIS_PARAM, yearBasis } from "@/lib/taxonomy";
import { getI18n, localeFromParams } from "@/i18n/server";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ lang: string; slug: string }>; searchParams: SP }): Promise<Metadata> {
  const { slug } = await params;
  await localeFromParams(params);
  const { t: tr } = await getI18n();
  const basis = yearBasis((await searchParams)[YEAR_BASIS_PARAM]);
  const t = await getTaxonomyTerm("anos", slug, basis);
  if (!t) return { title: tr(TAXONOMIES.anos.title) };
  return { title: basis === "reference-book" ? tr("Digimon no Reference Book em {ano}", { ano: t.name }) : tr("Digimon lançados em {ano}", { ano: t.name }) };
}

export default async function Page({ params, searchParams }: { params: Promise<{ lang: string; slug: string }>; searchParams: SP }) {
  const { slug } = await params;
  await localeFromParams(params);
  const sp = await searchParams;
  return <TaxonomyTermPage kind="anos" slug={slug} page={Number(sp.pagina) || 1} basis={yearBasis(sp[YEAR_BASIS_PARAM])} />;
}
