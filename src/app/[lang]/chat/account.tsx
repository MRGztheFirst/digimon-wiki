"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LogOut, Trash2, X } from "lucide-react";
import { Portrait } from "@/components/pixel-bubble";
import { useI18n } from "@/i18n/client";
import type { Partner } from "@/lib/chat/partners";
import { cn } from "@/lib/utils";
import { CopyButton } from "../apoiar/copy-button";
import { call, type Me } from "./api";
import { PartnerPicker } from "./partner-picker";

const FOOT = "btn h-10 gap-2 px-2 text-muted hover:text-fg";

type Props = { user: Extract<Me, { state: "user" }>; partners: Partner[]; onRefresh: () => Promise<void>; onDeleted: () => void };

// Botão com o retrato da pessoa, que abre o cartão da conta.
export function Account({ user, partners, onRefresh, onDeleted }: Props) {
  const { t } = useI18n();
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [picked, setPicked] = useState(user.partner);
  const partner = partners.find((p) => p.slug === picked) ?? partners[0];
  const color = { "--c": partner.color } as React.CSSProperties;

  useEffect(() => setPicked(user.partner), [user.partner]);

  return (
    <>
      <button
        type="button"
        onClick={() => { setLeaving(false); dialog.current?.showModal(); }}
        aria-label={t("Minha conta: {nick}", { nick: user.nick })}
        title={t("Minha conta: {nick}", { nick: user.nick })}
        style={color}
        className="flex h-9 shrink-0 items-center gap-2 rounded-[6px] pr-1 font-brand text-sm font-semibold transition-colors hover:bg-surface-2 sm:pr-3"
      >
        <Portrait slug={partner.slug} sizes="36px" className="h-9 w-9 [--s:2px]" />
        <span className="hidden max-w-36 truncate sm:inline">{user.nick}</span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={title}
        style={color}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="holo m-auto w-[min(34rem,calc(100vw-1.5rem))] max-w-none bg-transparent p-0 text-fg backdrop:bg-black/65"
      >
        <div className="px-cut px-edge bg-(--card) [--card:color-mix(in_oklab,var(--c)_68%,white)] [--s:4px]">
          <div className="px-cut scroll-slim max-h-[calc(100dvh-3rem)] overflow-y-auto bg-surface [--s:4px]">
            <div className="relative isolate flex items-center gap-4 overflow-hidden bg-(--card) py-3 pl-3 pr-14 text-[#15110d] transition-colors duration-300 motion-reduce:transition-none sm:gap-6 sm:pl-6">
              <div aria-hidden="true" className="absolute inset-0 -z-10 [background:radial-gradient(circle_at_7rem_60%,rgb(255_255_255/0.6),transparent_9rem)]" />
              <img src={`/art/${partner.slug}.avif`} alt={partner.name} className="h-32 w-32 shrink-0 object-contain mix-blend-multiply sm:h-44 sm:w-44" />
              <div className="min-w-0 flex-1">
                {user.owner && <p className="mb-2 w-fit bg-[#15110d] px-2 py-0.5 font-brand text-xs font-semibold text-white">{t("criador do site")}</p>}
                <h2 id={title} className={cn("font-brand font-bold leading-none [overflow-wrap:anywhere]", user.nick.length > 11 ? "text-xl sm:text-[1.7rem]" : "text-2xl sm:text-4xl")}>{user.nick}</h2>
                <p className="mt-2 text-sm font-medium sm:text-base">{t("Parceiro: {name}", { name: partner.name })}</p>
              </div>
              <button type="button" className="absolute right-3 top-3 grid h-9 w-9 cursor-pointer place-items-center rounded-[6px] transition-colors hover:bg-black/15 focus-visible:outline-2 focus-visible:outline-[#15110d]" aria-label={t("Fechar")} onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
            </div>

            <div className="p-4 sm:p-6">
              <PartnerPicker
                partners={partners}
                value={picked}
                legend={t("Trocar de parceiro")}
                onChange={async (slug) => {
                  setPicked(slug);
                  await call("me", "PATCH", { partner: slug });
                  await onRefresh();
                }}
              />

              <div className="mt-6 border-t border-line pt-4">
                {leaving ? (
                  <div role="alert">
                    <p className="font-brand text-lg font-semibold">{t("Apagar a conta de vez?")}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{t("Seu apelido e as mensagens que você escreveu somem. As mensagens das outras pessoas continuam. Não dá para desfazer.")}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn h-10 bg-red-600 font-semibold text-white hover:bg-red-700"
                        onClick={async () => {
                          const r = await call("me", "DELETE");
                          dialog.current?.close();
                          if (r.ok) onDeleted();
                          await onRefresh();
                        }}
                      >
                        {t("Apagar de vez")}
                      </button>
                      <button type="button" className="btn btn-ghost h-10" onClick={() => setLeaving(false)}>{t("Cancelar")}</button>
                    </div>
                  </div>
                ) : (
                  <div className="-mx-2 grid grid-cols-2 justify-items-start gap-x-1 sm:flex sm:justify-between">
                    <button type="button" className={FOOT} onClick={async () => { await call("logout", "POST"); dialog.current?.close(); await onRefresh(); }}><LogOut size={16} aria-hidden="true" />{t("Sair")}</button>
                    <CopyButton value={user.code} label={t("Copiar código da conta")} className={cn(FOOT, "order-last col-span-2 sm:order-none")} />
                    <button type="button" className={cn(FOOT, "hover:text-red-600 dark:hover:text-red-400")} onClick={() => setLeaving(true)}><Trash2 size={16} aria-hidden="true" />{t("Apagar minha conta")}</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
