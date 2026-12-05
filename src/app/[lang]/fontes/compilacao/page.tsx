import type { Metadata } from "next";
import Link from "@/components/link";
import { Container, PageHeader, Section } from "@/components/ui";
import { REVIEW_STATUSES } from "@/lib/constants";
import { ATTACK_BASIS, CLASSIFICATION_BASIS, EDGE_BASIS, compiledData } from "@/lib/compiled";
import { cn } from "@/lib/utils";
import { getI18n, localeFromParams } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t("Como a equipe compila") };
}

function Marker({ color }: { color: string }) {
  return <span className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />;
}

export default async function CompiledPage({ params }: { params: Promise<{ lang: string }> }) {
  await localeFromParams(params);
  const { t, td, ln, num } = await getI18n();
  const data = await compiledData();
  const basisList = (b: string | string[]) => (Array.isArray(b) ? b : b.split(" · ")).map((x) => td(x)).join(", ");
  const color = REVIEW_STATUSES.compiled.color;
  const rows: [string, string, number][] = [
    [t("Classificação (nível, atributo e tipo)"), basisList(CLASSIFICATION_BASIS), data.classification],
    [t("Golpes"), basisList(ATTACK_BASIS), data.attacks],
    [t("Ligações da árvore evolutiva"), basisList(EDGE_BASIS), data.edges],
    [t("Evoluções nos jogos"), t("veja por jogo abaixo"), data.contexts],
    [t("Requisitos de evolução"), t("veja por jogo abaixo"), data.requirements],
  ];
  const head = "hidden gap-4 border-b border-line bg-surface-2/60 px-4 py-2 font-mono text-[10.5px] uppercase tracking-wider text-muted sm:grid";

  return (
    <div>
      <PageHeader crumbs={[["/fontes", t("Fontes e confiabilidade")], [null, t("Como a equipe compila")]]} eyebrow={t("Compilado pela equipe")} title={t("Como a equipe compila")}
        subtitle={t("Um dado passa para a Digimon Database quando aparece igual em duas fontes independentes. As fontes de origem continuam creditadas em cada registro.")} />
      <Container className="space-y-14 py-10">
        <Section id="dados" title={t("O que já foi cruzado")}>
          <div className="overflow-hidden rounded-[8px] border border-line">
            <div className={cn(head, "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_100px]")}>
              <span>{t("Dado")}</span>
              <span>{t("Cruzado entre")}</span>
              <span className="text-right">{t("Registros")}</span>
            </div>
            {rows.map(([label, basis, n]) => (
              <div key={label} className="grid gap-1.5 border-b border-line bg-surface px-4 py-3.5 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_100px] sm:items-center sm:gap-4">
                <span className="flex items-center gap-2.5 text-sm font-semibold"><Marker color={color} />{label}</span>
                <span className="text-sm text-muted">{basis}</span>
                <span className="font-mono text-sm tabular-nums sm:text-right">{num(n)}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section id="jogos" title={t("Por jogo")} description={t("Requisitos que vêm de um só guia ficam marcados como “um guia de jogador” até aparecerem em uma segunda fonte.")}>
          <div className="overflow-hidden rounded-[8px] border border-line">
            <div className={cn(head, "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_90px_90px]")}>
              <span>{t("Jogo")}</span>
              <span>{t("Cruzado entre")}</span>
              <span className="text-right">{t("Evoluções")}</span>
              <span className="text-right">{t("Requisitos")}</span>
            </div>
            {data.games.map((g) => (
              <div key={g.media.id} className="grid gap-1.5 border-b border-line bg-surface px-4 py-3.5 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_90px_90px] sm:items-center sm:gap-4">
                <Link href={`/universos/${g.media.slug}`} className="flex items-center gap-2.5 text-sm font-semibold hover:text-primary"><Marker color={g.media.color} />{ln(g.media)}</Link>
                <span className="text-sm text-muted">{basisList([...g.bases])}</span>
                <span className={cn("font-mono text-sm tabular-nums sm:text-right", g.contexts ? "text-fg" : "text-muted")}>{num(g.contexts)}</span>
                <span className={cn("font-mono text-sm tabular-nums sm:text-right", g.requirements ? "text-fg" : "text-muted")}>{num(g.requirements)}</span>
              </div>
            ))}
          </div>
        </Section>
      </Container>
    </div>
  );
}
