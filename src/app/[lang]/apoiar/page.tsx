import type { Metadata } from "next";
import { ArrowUpRight, Globe, HandHeart, Heart, Hourglass, Mail, MessageSquareWarning, Server, Share2, Star } from "lucide-react";
import { Container, PageHeader } from "@/components/ui";
import { getI18n, localeFromParams } from "@/i18n/server";
import { CONTACT_EMAIL } from "@/lib/constants";
import { PIX_KEY, pixPayload, qrPath } from "@/lib/pix";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

const REPO = "https://github.com/MRGztheFirst/digimon-wiki";
const SPONSORS = "https://github.com/sponsors/MRGztheFirst";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t("Apoiar o Digimon DB"), description: t("O Digimon DB é gratuito e sem anúncios. Doe por Pix ou pelo GitHub Sponsors para ajudar a pagar o domínio e o servidor.") };
}

export default async function SupportPage({ params }: { params: Promise<{ lang: string }> }) {
  await localeFromParams(params);
  const { t, locale } = await getI18n();
  const brazil = locale === "pt";
  const payload = brazil ? pixPayload() : "";
  const qr = brazil ? qrPath(payload) : null;

  const costs: [React.ComponentType<{ size?: number }>, string, string][] = [
    [Globe, t("Domínio"), t("O endereço digimondb.com, renovado todo ano.")],
    [Server, t("Servidor"), t("Hoje o site roda num plano gratuito. Em breve ele precisa ir para um servidor pago, cobrado todo mês.")],
    [Hourglass, t("Tempo no projeto"), t("Mais horas para adicionar obras, traduzir perfis e corrigir os erros que vocês relatam.")],
  ];

  const helps: [React.ComponentType<{ size?: number }>, string, string, string | null][] = [
    [MessageSquareWarning, t("Encontrou um erro?"), t("Use o botão azul no canto de qualquer página. Ele abre um relato no GitHub já com o link da página, e eu corrijo assim que puder."), null],
    [Share2, t("Divulgue o site"), t("Mande o link para quem joga ou assiste Digimon. Cada pessoa nova ajuda o projeto a continuar."), null],
    [Star, t("Dê uma estrela no GitHub"), t("O código do site é aberto. Uma estrela no repositório ajuda mais gente a encontrar o projeto."), REPO],
  ];

  const pixCard = qr && (
    <div className="card rise-in overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
          <HandHeart size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-tight">{t("Doe com Pix")}</h2>
          <p className="text-sm text-muted">{t("Qualquer valor ajuda.")}</p>
        </div>
      </div>
      <div className="space-y-5 p-5">
        <figure className="mx-auto w-full max-w-[15rem]">
          <div className="plate rounded-lg p-3 text-bar">
            <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} role="img" aria-label={t("QR Code do Pix para doar ao Digimon DB")} className="block h-auto w-full" shapeRendering="crispEdges">
              <path d={qr.d} fill="currentColor" />
            </svg>
          </div>
          <figcaption className="mt-3 text-center text-sm leading-relaxed text-muted">{t("Abra o app do seu banco, escolha Pix e aponte a câmera para o código.")}</figcaption>
        </figure>

        <div>
          <div className="label mb-1.5">{t("Chave Pix (e-mail)")}</div>
          <div translate="no" className="select-all break-all rounded-md border border-line bg-surface-2/60 px-3 py-2 font-mono text-sm">{PIX_KEY}</div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <CopyButton value={PIX_KEY} label={t("Copiar chave")} className="btn-ghost" />
          <CopyButton value={payload} label={t("Copiar Pix Copia e Cola")} className="btn-primary" />
        </div>
        <p className="text-xs leading-relaxed text-muted">{t("No celular, copie o código Pix Copia e Cola e cole na área Pix do app do banco. O valor você escolhe na hora.")}</p>
      </div>
    </div>
  );

  const sponsorsCard = (
    <div className="card rise-in overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
          <Heart size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-tight">{t("Doe pelo GitHub Sponsors")}</h2>
          <p className="text-sm text-muted">{brazil ? t("Para quem está fora do Brasil.") : t("Qualquer valor ajuda.")}</p>
        </div>
      </div>
      <div className="space-y-4 p-5">
        <p className="text-sm leading-relaxed text-muted">{t("Doação única ou mensal, em dólar, com cartão de qualquer país. É preciso ter uma conta no GitHub.")}</p>
        <a href={SPONSORS} target="_blank" rel="noreferrer" className={cn("btn w-full", brazil ? "btn-ghost" : "btn-primary")}>
          {t("Apoiar no GitHub Sponsors")}
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
    </div>
  );

  return (
    <div>
      <PageHeader
        crumbs={[[null, t("Apoiar")]]}
        eyebrow={t("Apoiar")}
        title={t("Ajude a manter o Digimon DB no ar")}
        subtitle={t("O site é gratuito, não tem anúncios e é feito por uma pessoa só. As doações pagam o domínio e o servidor, que em breve vai passar a ser pago.")}
      />
      <Container className="py-10">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-14">
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:order-last lg:self-start" aria-label={t("Formas de doar")}>
            {pixCard}
            {sponsorsCard}
          </aside>

          <div className="space-y-12">
            <section className="reveal space-y-4" aria-labelledby="costs-title">
              <h2 id="costs-title" className="font-display text-2xl font-semibold tracking-tight">{t("Para onde vai o dinheiro")}</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-[8px] border border-line">
                {costs.map(([Icon, title, desc]) => (
                  <li key={title} className="flex items-start gap-4 bg-surface px-4 py-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-medium">{title}</h3>
                      <p className="text-sm leading-relaxed text-muted">{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="reveal space-y-4" aria-labelledby="help-title">
              <h2 id="help-title" className="font-display text-2xl font-semibold tracking-tight">{t("Outras formas de ajudar")}</h2>
              <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {helps.map(([Icon, title, desc, href]) => {
                  const body = (
                    <>
                      <div className="flex items-start justify-between">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true"><Icon size={18} /></span>
                        {href && <ArrowUpRight size={16} className="text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none" aria-hidden="true" />}
                      </div>
                      <h3 className="font-semibold group-hover:text-primary">{title}</h3>
                      <p className="text-sm leading-relaxed text-muted">{desc}</p>
                    </>
                  );
                  return href ? (
                    <a key={title} href={href} target="_blank" rel="noreferrer" className="card group space-y-2 p-5 transition-colors hover:border-primary/50">{body}</a>
                  ) : (
                    <div key={title} className="card space-y-2 p-5">{body}</div>
                  );
                })}
              </div>
            </section>

            <p className="reveal flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <Mail size={16} aria-hidden="true" />
              {t("Dúvidas sobre doações? Escreva para")}
              <a href={`mailto:${CONTACT_EMAIL}`} translate="no" className="break-all font-medium text-primary hover:underline">{CONTACT_EMAIL}</a>
            </p>
          </div>
        </div>
      </Container>
    </div>
  );
}
