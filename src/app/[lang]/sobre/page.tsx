import type { Metadata } from "next";
import Link from "@/components/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { PX } from "@/components/pixel-icons";
import { db } from "@/lib/db";
import { Container, PageHeader } from "@/components/ui";
import { DigimonAvatar } from "@/components/digimon-avatar";
import { OwnerLinks } from "@/components/owner-links";
import { CONTACT_EMAIL } from "@/lib/constants";
import { getI18n, localeFromParams } from "@/i18n/server";

const REPO = "https://github.com/MRGztheFirst/digimon-wiki";
const GITHUB = "https://github.com/MRGztheFirst";
const REDDIT = "https://www.reddit.com/user/yArt__/";
const PORTFOLIO = "https://mrgz.arthuroliveira.workers.dev/";
const PHOTO = "https://avatars.githubusercontent.com/u/285446569?v=4&s=160";
const FAVORITE = "gaioumon";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t("Sobre o projeto"), description: t("Uma enciclopédia de Digimon feita por fã, com a fonte de cada informação, em português, inglês e japonês.") };
}

function Ext({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} {...(href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noreferrer" })} className={className}>
      {children}
    </a>
  );
}

export default async function AboutPage({ params }: { params: Promise<{ lang: string }> }) {
  await localeFromParams(params);
  const { t, dn, num } = await getI18n();
  const [nDigimon, nEvo, nMedia, fav] = await Promise.all([
    db.digimon.count(),
    db.evolution.count(),
    db.media.count(),
    db.digimon.findUnique({ where: { slug: FAVORITE }, select: { slug: true, name: true, nameJp: true, imageUrl: true, stage: { select: { name: true, color: true } }, attribute: { select: { name: true } } } }),
  ]);

  const stats: [React.ComponentType<{ size?: number }>, string, string][] = [
    [PX.sources, num(nDigimon), t("Digimon")],
    [PX.lines, num(nEvo), t("evoluções")],
    [PX.manga, num(nMedia), t("universos")],
    [PX.languages, "3", t("idiomas")],
  ];

  const sources: [string, string, string][] = [
    ["Digimon Reference Book", "https://digimon.net/reference/", t("Perfis oficiais da Bandai.")],
    ["Wikimon", "https://wikimon.net/", t("Evoluções, golpes, aparições e artes oficiais.")],
    ["Digi-API", "https://digi-api.com/", t("Dados base e requisitos de evolução.")],
  ];

  const contacts: [React.ComponentType<{ size?: number }>, string, string, string][] = [
    [PX.mail, t("E-mail"), CONTACT_EMAIL, `mailto:${CONTACT_EMAIL}`],
    [PX.user, t("Portfólio"), "mrgz.arthuroliveira.workers.dev", PORTFOLIO],
    [MessageCircle, "Reddit", "u/yArt__", REDDIT],
    [PX.code, "GitHub", "MRGztheFirst", GITHUB],
    [PX.lines, t("Código do site"), "digimon-wiki", REPO],
  ];

  return (
    <div>
      <PageHeader
        crumbs={[[null, t("Sobre")]]}
        eyebrow={t("Sobre")}
        title={t("Sobre o projeto")}
        subtitle={t("Uma enciclopédia de Digimon feita por fã, com a fonte de cada informação, em português, inglês e japonês.")}
      />
      <Container className="space-y-14 py-10">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map(([Icon, value, label], i) => (
            <div key={label} className="card rise-in flex items-center gap-3 p-4" style={{ animationDelay: `${i * 70}ms` }}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon size={19} />
              </span>
              <div className="min-w-0">
                <div className="font-display text-2xl font-semibold tabular-nums leading-none">{value}</div>
                <div className="mt-1 text-xs text-muted">{label}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14">
          <div className="space-y-12">
            <section className="reveal space-y-4">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{t("O que é o Digimon DB")}</h2>
              <div className="prose-wiki text-[15px] text-fg/85">
                <p>{t("O Digimon DB reúne perfis, linhas evolutivas, golpes e as aparições de cada Digimon em jogos, animes e outras obras. Tudo pode ser filtrado, comparado e navegado pela árvore evolutiva.")}</p>
                <p>{t("A regra principal é não inventar nada. Cada dado mostra de onde veio e em que contexto vale. Quando não existe fonte confiável, o campo aparece como “Não documentado”.")}</p>
              </div>
            </section>

            <section className="reveal space-y-4">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{t("De onde vêm os dados")}</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-[8px] border border-line">
                {sources.map(([name, href, desc]) => (
                  <li key={name}>
                    <Ext href={href} className="group flex items-center gap-4 bg-surface px-4 py-3.5 transition-colors hover:bg-surface-2/60">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium group-hover:text-primary">{name}</div>
                        <div className="text-sm text-muted">{desc}</div>
                      </div>
                      <ArrowUpRight size={16} className="shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                    </Ext>
                  </li>
                ))}
              </ul>
              <Link href="/fontes" className="nav-link">
                {t("Ver todas as fontes e níveis de confiabilidade")}
              </Link>
            </section>

            <section className="reveal grid gap-4 sm:grid-cols-2">
              <div className="card space-y-2 p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><PX.report size={18} /></span>
                <h3 className="font-semibold">{t("Encontrou um erro?")}</h3>
                <p className="text-sm leading-relaxed text-muted">{t("Use o botão azul no canto de qualquer página. Ele abre um relato no GitHub já com o link da página, e eu corrijo assim que puder.")}</p>
              </div>
              <div className="card space-y-2 p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><PX.share size={18} /></span>
                <h3 className="font-semibold">{t("Quer usar os dados?")}</h3>
                <p className="text-sm leading-relaxed text-muted">{t("Fale comigo pelo Reddit ou pelo GitHub. Se usar, dê crédito ao Digimon DB e às fontes originais: Wikimon, Digi-API e Digimon Reference Book.")}</p>
              </div>
            </section>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <div className="card reveal">
              <div className="space-y-4 p-5">
                <div className="flex items-center gap-4">
                  <img src={PHOTO} alt="Arthur Oliveira" width={64} height={64} className="h-16 w-16 shrink-0 rounded-full bg-surface-2 object-cover ring-2 ring-line" />
                  <div className="min-w-0">
                    <div className="label">{t("Quem faz")}</div>
                    <div className="mt-0.5 font-display text-xl font-semibold">Arthur Oliveira</div>
                    <p className="text-sm text-muted">{t("Criador e mantenedor do Digimon DB.")}</p>
                  </div>
                </div>
                {fav && (
                  <Link
                    href={`/digimon/${fav.slug}`}
                    className="group relative flex items-center gap-3 overflow-hidden rounded-lg border p-2.5 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-lg"
                    style={{ "--c": fav.stage?.color ?? "var(--primary)", borderColor: "color-mix(in oklab, var(--c) 45%, var(--line))", background: "color-mix(in oklab, var(--c) 8%, var(--surface))" } as React.CSSProperties}
                  >
                    <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-40 blur-2xl transition-opacity group-hover:opacity-80" style={{ background: "var(--c)" }} />
                    <DigimonAvatar name={dn(fav)} imageUrl={fav.imageUrl} color={fav.stage?.color} sizes="56px" className="h-14 w-14 shrink-0 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
                    <div className="relative min-w-0 flex-1">
                      <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "color-mix(in oklab, var(--c) 70%, var(--fg))" }}>
                        <PX.support size={11} className="fill-current transition-transform group-hover:scale-125" />
                        {t("Digimon favorito")}
                      </div>
                      <div className="truncate font-display text-lg font-semibold leading-tight">{dn(fav)}</div>
                      <div className="text-xs text-muted">{[fav.stage && t(fav.stage.name), fav.attribute && t(fav.attribute.name).split(" (")[0]].filter(Boolean).join(" · ")}</div>
                    </div>
                  </Link>
                )}
                <ul className="space-y-2">
                  {contacts.map(([Icon, label, handle, href]) => (
                    <li key={href}>
                      <Ext href={href} className="group flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 transition-colors hover:border-primary/50 hover:bg-primary/5">
                        <span className="text-muted group-hover:text-primary"><Icon size={17} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{label}</span>
                          <span className="block truncate font-mono text-xs text-muted">{handle}</span>
                        </span>
                        <ArrowUpRight size={15} className="text-muted group-hover:text-primary" />
                      </Ext>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="card reveal space-y-2 border-dashed p-5">
              <div className="flex items-center gap-2 text-sm font-semibold"><PX.compare size={16} className="text-muted" />{t("Aviso legal")}</div>
              <p className="text-sm leading-relaxed text-muted"><OwnerLinks text={t("Enciclopédia feita por fã. Digimon, seus nomes e artes são propriedade de Bandai Namco e Toei Animation. Este projeto não é afiliado a elas.")} /></p>
            </div>
          </aside>
        </div>
      </Container>
    </div>
  );
}
