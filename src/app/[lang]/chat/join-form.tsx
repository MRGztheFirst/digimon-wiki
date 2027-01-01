"use client";

import { useId, useState } from "react";
import { useI18n } from "@/i18n/client";
import type { Partner } from "@/lib/chat/partners";
import { call, errorText } from "./api";
import { PartnerPicker } from "./partner-picker";

export function JoinForm({ partners, onDone, onLeave }: { partners: Partner[]; onDone: () => void; onLeave: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [nick, setNick] = useState("");
  const [partner, setPartner] = useState(partners[0].slug);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await call("join", "POST", { nick, partner, agree });
    setBusy(false);
    if (r.ok || r.error === "login" || r.error === "banned") return onDone();
    setError(r.error);
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor={`${id}-nick`} className="mb-1.5 block font-medium">{t("Escolha seu apelido no chat")}</label>
        <div className="px-cut px-edge max-w-xs [--c:color-mix(in_oklab,var(--muted)_50%,var(--surface))] focus-within:[--c:var(--primary)]">
          <input id={`${id}-nick`} className="px-cut block h-11 w-full bg-bg px-4 font-brand text-base font-semibold focus:outline-none" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} autoComplete="off" required aria-describedby={`${id}-help`} />
        </div>
        <p id={`${id}-help`} className="mt-1.5 text-sm text-muted">{t("Todo mundo vai ver. Não use seu nome completo.")}</p>
      </div>
      <div className="max-w-xl"><PartnerPicker partners={partners} value={partner} onChange={setPartner} legend={t("Escolha seu parceiro")} /></div>
      <label className="group flex w-fit max-w-prose cursor-pointer items-center gap-3 py-1 text-[15px]">
        <span className="relative h-7 w-7 shrink-0">
          <input type="checkbox" className="peer absolute inset-0 cursor-pointer opacity-0" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
          <span aria-hidden="true" className="px-cut px-edge pointer-events-none block h-full w-full transition-colors [--c:color-mix(in_oklab,var(--muted)_70%,var(--surface))] [--s:2px] group-hover:[--c:var(--primary)] peer-checked:[--c:var(--primary)] peer-checked:[&_svg]:scale-100 peer-checked:[&>span]:bg-primary">
            <span className="px-cut grid h-full w-full place-items-center bg-bg transition-colors [--s:2px]">
              <svg viewBox="0 0 8 7" shapeRendering="crispEdges" className="w-4 scale-0 text-primary-fg transition-transform duration-150 motion-reduce:transition-none">
                <path d="M6 0h2v2h-1v1h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-2h2v1h1v1h1v-1h1v-1h1z" fill="currentColor" />
              </svg>
            </span>
          </span>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary" />
        </span>
        {t("Tenho 13 anos ou mais e aceito as regras do chat.")}
      </label>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t(errorText(error))}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary h-11 px-6 font-brand font-semibold disabled:opacity-50" disabled={busy}>{t("Entrar no chat")}</button>
        <button type="button" className="btn text-muted hover:text-fg" onClick={onLeave}>{t("Cancelar")}</button>
      </div>
    </form>
  );
}
