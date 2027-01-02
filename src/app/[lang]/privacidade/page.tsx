import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/ui";
import { LOCALE_INFO } from "@/i18n/config";
import { CONTACT_EMAIL } from "@/lib/constants";
import { getI18n, localeFromParams } from "@/i18n/server";

const UPDATED = new Date("2027-01-02T12:00:00Z");

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t } = await getI18n();
  return { title: t("Política de privacidade"), description: t("O que o Digimon DB guarda, para que serve e como apagar.") };
}

export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  await localeFromParams(params);
  const { t, locale } = await getI18n();
  const date = new Intl.DateTimeFormat(LOCALE_INFO[locale].htmlLang, { dateStyle: "long", timeZone: "UTC" }).format(UPDATED);

  const sections: [string, string[]][] = [
    [t("Para usar o site"), [
      t("Você não precisa de conta para usar a enciclopédia nem para ler o chat."),
      t("Seu navegador guarda algumas preferências, como o idioma, o tema e o progresso no Digimon do Dia. Elas servem só para o site funcionar do jeito que você deixou."),
      t("O site não tem anúncios e não vende nem compartilha seus dados para publicidade."),
      t("Como em qualquer site, o servidor e a Cloudflare, que protege o Digimon DB, recebem seu endereço IP para entregar as páginas e barrar ataques."),
      t("O site conta quantas vezes cada página é vista, para saber o que melhorar. A contagem não guarda quem visitou nem usa cookies."),
    ]],
    [t("Login com Google no chat"), [
      t("O login com Google serve só para saber que é a mesma pessoa voltando ao chat."),
      t("O site recebe do Google apenas um número que identifica sua conta. Ele não recebe seu e-mail, seu nome, sua foto nem sua senha."),
      t("Esse número não é gravado. O que fica guardado é um código criado a partir dele."),
      t("Esses dados não são usados para mais nada e não são passados para outras pessoas ou empresas."),
    ]],
    [t("O que o chat guarda"), [
      t("Seu apelido, seu parceiro, suas mensagens, as denúncias que você fez e o código da conta."),
      t("Um cookie que mantém você conectado por até 30 dias. Ele some quando você sai."),
      t("O horário da sua última mensagem, por um tempo curto, para valer a espera de 90 segundos."),
      t("Apelido, parceiro e mensagens são públicos: qualquer visitante pode ver."),
    ]],
    [t("Como apagar"), [
      t("No chat, clique no seu retrato e em “Apagar minha conta”. O apelido, as mensagens e as denúncias somem na hora."),
      t("O chat tem uma cópia de segurança diária, guardada só no servidor por até 7 dias. O que você apagar some dela depois desse prazo."),
      t("Se a conta foi bloqueada por quebrar as regras, o código e o apelido continuam na lista de bloqueio."),
      t("Você também pode tirar o acesso do Digimon DB na página de segurança da sua conta Google."),
      t("O chat é para quem tem 13 anos ou mais."),
    ]],
  ];

  return (
    <div>
      <PageHeader crumbs={[[null, t("Privacidade")]]} title={t("Política de privacidade")} subtitle={t("O que o Digimon DB guarda, para que serve e como apagar.")} />
      <Container className="py-10">
        <div className="max-w-prose space-y-10">
          {sections.map(([title, items]) => (
            <section key={title}>
              <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-fg/85 marker:text-primary">
                {items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
          ))}
          <section>
            <h2 className="font-display text-2xl font-semibold tracking-tight">{t("Fale comigo")}</h2>
            <p className="mt-3 leading-relaxed text-fg/85">
              {t("Dúvidas ou pedidos sobre seus dados:")}{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-primary underline-offset-2 [overflow-wrap:anywhere] hover:underline">{CONTACT_EMAIL}</a>
            </p>
          </section>
          <p className="text-sm text-muted">{t("Atualizada em {date}", { date })}</p>
        </div>
      </Container>
    </div>
  );
}
