import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import Link from "@/components/link";
import { Container, PageHeader, Section } from "@/components/ui";
import { ATTACK_BASIS, CLASSIFICATION_BASIS, EDGE_BASIS, compiledData } from "@/lib/compiled";
import { getI18n, localeFromParams } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t("Como a equipe compila") };
}

const SHOWN = 12;
type Game = Awaited<ReturnType<typeof compiledData>>["games"][number];

export default async function CompiledPage({ params }: { params: Promise<{ lang: string }> }) {
  await localeFromParams(params);
  const { t, td, ln, num } = await getI18n();
  const data = await compiledData();
  const basisList = (b: string | string[]) => (Array.isArray(b) ? b : b.split(" · ")).map((x) => td(x)).join(", ");
  const rows: [string, string, number][] = [
    [t("Classificação (nível, atributo e tipo)"), basisList(CLASSIFICATION_BASIS), data.classification],
    [t("Golpes"), basisList(ATTACK_BASIS), data.attacks],
    [t("Ligações da árvore evolutiva"), basisList(EDGE_BASIS), data.edges],
    [t("Evoluções nos jogos"), t("veja por jogo abaixo"), data.contexts],
    [t("Requisitos de evolução"), t("veja por jogo abaixo"), data.requirements],
  ];
  // Uma linha por jogo. As fontes e o link aparecem ao abrir.
  const row = (g: Game) => (
    <li key={g.media.id} className="min-w-0 border-b border-line">
      <details className="group/jogo">
        <summary className="flex cursor-pointer list-none items-center gap-2.5 py-2 text-sm hover:text-primary [&::-webkit-details-marker]:hidden">
          <span className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: g.media.color }} aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-medium">{ln(g.media)}</span>
          <span className="shrink-0 font-mono text-xs tabular-nums text-muted">{num(g.contexts + g.requirements)}</span>
          <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open/jogo:rotate-180" />
        </summary>
        <div className="space-y-1 pb-3 pl-3.5 text-xs leading-relaxed text-muted">
          <p>{t("Evoluções")}: {num(g.contexts)} · {t("Requisitos")}: {num(g.requirements)}</p>
          <p>{t("Fontes")}: {basisList([...g.bases])}</p>
          <Link href={`/universos/${g.media.slug}`} className="link">{t("Ver a obra")}</Link>
        </div>
      </details>
    </li>
  );
  const grid = "grid items-start gap-x-8 sm:grid-cols-2 xl:grid-cols-3";

  return (
    <div>
      <PageHeader crumbs={[["/fontes", t("Fontes e confiabilidade")], [null, t("Como a equipe compila")]]} title={t("Como a equipe compila")}
        subtitle={t("Dados reunidos de fontes da comunidade e cruzados quando há mais de uma. Cada registro mantém o crédito da fonte de origem.")} />
      <Container className="space-y-10 py-8">
        <Section id="dados" title={t("O que já foi cruzado")}>
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
            {rows.map(([label, basis, n]) => (
              <div key={label} className="flex min-w-0 flex-col">
                <dt className="order-2 text-sm font-medium">{label}</dt>
                <dd className="order-1 font-display text-2xl font-semibold tabular-nums">{num(n)}</dd>
                <dd className="order-3 mt-1 text-xs leading-relaxed text-muted">{basis}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="jogos" title={t("Por jogo")} description={t("O número soma evoluções e requisitos. Abra um jogo para ver cada um e as fontes.")}>
          <ul className={grid}>{data.games.slice(0, SHOWN).map(row)}</ul>
          {data.games.length > SHOWN && (
            <details className="group/mais mt-5">
              <summary className="btn btn-ghost w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <span className="group-open/mais:hidden">{t("Mostrar os outros {n}", { n: data.games.length - SHOWN })}</span>
                <span className="hidden group-open/mais:inline">{t("Mostrar menos")}</span>
                <ChevronDown size={15} aria-hidden="true" className="transition-transform group-open/mais:rotate-180" />
              </summary>
              <ul className={`${grid} mt-4`}>{data.games.slice(SHOWN).map(row)}</ul>
            </details>
          )}
        </Section>
      </Container>
    </div>
  );
}
