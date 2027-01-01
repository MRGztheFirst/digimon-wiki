import Link from "@/components/link";
import { Bubble, Portrait } from "@/components/pixel-bubble";
import { Container } from "@/components/ui";
import { getI18n } from "@/i18n/server";
import { PARTNERS } from "@/lib/chat/partners";

const tint = (color: string) => ({ "--c": color }) as React.CSSProperties;
// Azul do Gabumon um pouco mais escuro, para o texto branco ficar legível.
const REPLY = "#2563eb";
const FACE = "h-16 w-16 sm:h-20 sm:w-20";

// Faixa de convite para o chat: um Digimon pergunta e a resposta do outro é o botão.
export async function ChatTeaser() {
  const { t } = await getI18n();
  return (
    <section className="px-room holo border-y border-[color-mix(in_oklab,var(--holo)_30%,var(--line))]">
      <Container>
        <Link href="/chat" className="group grid gap-6 py-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-12">
          <div>
            <h2 className="font-brand text-2xl font-bold tracking-tight md:text-3xl">{t("Chat da comunidade")}</h2>
            <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-muted">{t("Fale de Digimon com fãs em português, inglês e japonês.")}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="flex items-center gap-1.5" style={tint(PARTNERS.agumon)}>
              <Portrait slug="agumon" sizes="80px" className={FACE} />
              <Bubble className="font-brand font-semibold leading-snug sm:text-lg">{t("Qual é o seu Digimon favorito?")}</Bubble>
            </div>
            <div className="flex items-center justify-end gap-1.5 transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none" style={tint(REPLY)}>
              <Bubble side="right" solid className="font-brand font-bold leading-snug sm:text-lg">{t("Conta pra gente no chat!")}</Bubble>
              <Portrait slug="gabumon" sizes="80px" className={FACE} />
            </div>
          </div>
        </Link>
      </Container>
    </section>
  );
}
