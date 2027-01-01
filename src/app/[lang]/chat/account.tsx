"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { Portrait } from "@/components/pixel-bubble";
import { useI18n } from "@/i18n/client";
import type { Partner } from "@/lib/chat/partners";
import { CopyButton } from "../apoiar/copy-button";
import { call, type Me } from "./api";
import { PartnerPicker } from "./partner-picker";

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
        <div className="px-cut px-edge [--s:4px]">
          <div className="px-cut scroll-slim max-h-[calc(100dvh-3rem)] overflow-y-auto bg-surface [--s:4px]">
            <div className="flex items-center gap-4 p-4 sm:gap-5 sm:p-6" style={{ background: "radial-gradient(color-mix(in oklab, var(--c) 32%, transparent) 1px, transparent 1px) 0 0 / 10px 10px, color-mix(in oklab, var(--c) 16%, var(--surface))" }}>
              <Portrait slug={partner.slug} name={partner.name} sizes="128px" className="h-24 w-24 sm:h-32 sm:w-32" />
              <div className="min-w-0 flex-1">
                <h2 id={title} className="font-brand text-2xl font-bold leading-tight [overflow-wrap:anywhere] sm:text-3xl">{user.nick}</h2>
                <p className="mt-1 text-sm">{t("Parceiro: {name}", { name: partner.name })}</p>
                {user.owner && <p className="mt-2 w-fit rounded-[3px] bg-primary px-1.5 font-brand text-xs font-semibold text-primary-fg">{t("criador do site")}</p>}
              </div>
              <button type="button" className="holo-btn self-start" aria-label={t("Fechar")} onClick={() => dialog.current?.close()}><X size={17} aria-hidden="true" /></button>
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

              <div className="mt-6 border-t border-line pt-5">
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
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className="btn btn-ghost h-10" onClick={async () => { await call("logout", "POST"); dialog.current?.close(); await onRefresh(); }}>{t("Sair")}</button>
                    <CopyButton value={user.code} label={t("Copiar código da conta")} className="h-10 text-muted hover:text-fg" />
                    <button type="button" className="btn h-10 text-red-600 hover:underline sm:ml-auto dark:text-red-400" onClick={() => setLeaving(true)}>{t("Apagar minha conta")}</button>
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
