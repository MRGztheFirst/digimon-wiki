import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/ui";
import { DailyGame } from "@/components/daily-game";
import { getI18n, localeFromParams } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return {
    title: t("Digimon do Dia"),
    description: t("Adivinhe o Digimon secreto de hoje pelo estágio, atributo, tipo, família e ano de estreia. Um novo desafio todo dia."),
  };
}

export default async function DailyChallenge({ params }: { params: Promise<{ lang: string }> }) {
  await localeFromParams(params);
  const { t } = await getI18n();
  return (
    <>
      <PageHeader
        eyebrow={t("Desafio diário")}
        title={t("Digimon do Dia")}
        subtitle={t("Adivinhe o Digimon secreto de hoje. Cada palpite mostra o que bate com ele: estágio, atributo, tipo, família e ano de estreia.")}
        crumbs={[[null, t("Digimon do Dia")]]}
      />
      <Container className="max-w-4xl py-8 md:py-10">
        <DailyGame />
      </Container>
    </>
  );
}
