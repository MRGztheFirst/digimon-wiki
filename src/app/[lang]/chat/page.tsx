import type { Metadata } from "next";
import Link from "@/components/link";
import { PX } from "@/components/pixel-icons";
import { Breadcrumbs, Container } from "@/components/ui";
import { getI18n, localeFromParams } from "@/i18n/server";
import { PARTNERS } from "@/lib/chat/partners";
import { db } from "@/lib/db";
import { Bubble, Portrait } from "@/components/pixel-bubble";
import { ChatRoom } from "./chat-room";

const HOST = "gaioumon";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t("Chat da comunidade"), description: t("Um espaço para conversar sobre Digimon com quem usa o Digimon DB. Ler é livre; para escrever, entre com o Google.") };
}

export default async function ChatPage({ params }: { params: Promise<{ lang: string }> }) {
  await localeFromParams(params);
  const { t, dn } = await getI18n();
  const found = await db.digimon.findMany({ where: { slug: { in: [HOST, ...Object.keys(PARTNERS)] } }, select: { slug: true, name: true, nameJp: true } });
  const nameOf = (slug: string) => {
    const d = found.find((x) => x.slug === slug);
    return d ? dn(d) : slug;
  };
  const partners = Object.entries(PARTNERS).map(([slug, color]) => ({ slug, color, name: nameOf(slug) }));

  const rules = [
    t("Respeite todo mundo. Ofensa, preconceito e assédio são apagados e a conta é bloqueada."),
    t("Não passe telefone, e-mail, endereço nem rede social, seu ou de outra pessoa."),
    t("Links não são aceitos, para evitar golpe e spam."),
    t("Viu algo errado? Use o botão Denunciar."),
  ];
  const privacy = [
    t("As mensagens são públicas: qualquer visitante pode ler."),
    t("O site não recebe seu e-mail, seu nome nem sua foto do Google, e não grava seu IP no chat."),
    t("Ficam guardados seu apelido, seu parceiro, suas mensagens e um código que identifica a conta."),
    t("Ao apagar a conta, o apelido e as mensagens somem. Só contas bloqueadas continuam na lista de bloqueio."),
  ];

  return (
    <Container className="pb-10 pt-6 md:pt-8">
      <Breadcrumbs items={[[null, t("Chat")]]} />
      <h1 className="mb-5 font-brand text-3xl font-bold tracking-tight md:text-4xl">{t("Chat da comunidade")}</h1>
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-labelledby="thanks-title" className="holo flex items-start gap-1.5 lg:col-start-2 lg:row-start-1 lg:block" style={{ "--c": "var(--holo)" } as React.CSSProperties}>
          <Portrait slug={HOST} name={nameOf(HOST)} sizes="(min-width: 1024px) 336px, 72px" className="h-[4.5rem] w-[4.5rem] lg:aspect-[6/5] lg:h-auto lg:w-full" />
          <div className="min-w-0 flex-1 lg:hidden"><Bubble tail="top-6! translate-y-0!"><Thanks t={t} /></Bubble></div>
          <div className="mt-1.5 hidden lg:block"><Bubble side="top" inner="p-5"><Thanks t={t} /></Bubble></div>
        </section>

        <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1"><ChatRoom partners={partners} /></div>

        <div className="lg:col-start-2 lg:row-start-2">
          <Notes icon={<PX.flag className="text-primary" />} title={t("Regras")} items={rules} />
          <Notes icon={<PX.user className="text-primary" />} title={t("Seus dados")} items={privacy}>
            <Link href="/privacidade" className="nav-link">{t("Política de privacidade")}</Link>
          </Notes>
        </div>
      </div>
    </Container>
  );
}

function Thanks({ t }: { t: (key: string) => string }) {
  return (
    <>
      <h2 className="font-brand text-lg font-bold leading-tight lg:text-2xl">{t("Obrigado por estar aqui")}</h2>
      <p className="mt-1.5 text-sm leading-relaxed lg:text-[15px]">{t("Eu faço o Digimon DB sozinho, e muita gente nova chegou nas últimas semanas. Obrigado a cada um que pesquisou, avisou de um erro ou mandou o site para um amigo. Este chat é para vocês.")}</p>
      <p className="mt-2 text-sm text-muted">Arthur Oliveira, {t("criador do Digimon DB")}</p>
    </>
  );
}

function Notes({ icon, title, items, children }: { icon: React.ReactNode; title: string; items: string[]; children?: React.ReactNode }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 py-3.5 font-brand font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
        {icon}
        {title}
        <span aria-hidden="true" className="ml-auto text-muted group-open:hidden">+</span>
        <span aria-hidden="true" className="ml-auto hidden text-muted group-open:inline">−</span>
      </summary>
      <ul className="space-y-2.5 pb-4 text-sm leading-relaxed text-muted">
        {items.map((text) => <li key={text}>{text}</li>)}
      </ul>
      {children && <div className="pb-4">{children}</div>}
    </details>
  );
}
