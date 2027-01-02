"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Bubble, Portrait } from "@/components/pixel-bubble";
import { announceReports } from "@/components/mod-alert";
import { PX } from "@/components/pixel-icons";
import { useI18n } from "@/i18n/client";
import type { Partner } from "@/lib/chat/partners";
import { call, type Queue } from "./api";
import { ConfirmButton } from "./confirm-button";

export function ModPanel({ partners, onChange }: { partners: Partner[]; onChange: () => void }) {
  const { t } = useI18n();
  const [queue, setQueue] = useState<Queue | null>(null);

  const load = useCallback(async () => {
    const r = await call<Queue>("mod");
    if (!r.ok) return;
    setQueue(r);
    announceReports(r.reported.length);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => !document.hidden && load(), 30_000);
    return () => clearInterval(timer);
  }, [load]);

  const act = async (path: string, method: string, body: object) => {
    await call(path, method, body);
    await load();
    onChange();
  };

  if (!queue) return null;
  const count = queue.reported.length;
  return (
    <details className="group holo overflow-hidden rounded-[10px] border border-[color-mix(in_oklab,var(--holo)_35%,var(--line))] bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 font-brand font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
        <PX.flag className={count ? "text-amber-600 dark:text-amber-400" : "text-muted"} />
        {t("Moderação: {n} para revisar", { n: count })}
        <ChevronDown size={16} aria-hidden="true" className="ml-auto opacity-70 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="px-room border-t border-line p-4">
        {count === 0 ? (
          <p className="text-sm text-muted">{t("Nenhuma denúncia esperando.")}</p>
        ) : (
          <ul className="space-y-5">
            {queue.reported.map((m) => {
              const color = partners.find((p) => p.slug === m.partner)?.color ?? "var(--holo)";
              return (
                <li key={m.id} className="flex items-start gap-1.5" style={{ "--c": color } as React.CSSProperties}>
                  <Portrait slug={m.partner} className="h-12 w-12 sm:h-14 sm:w-14" />
                  <div className="min-w-0 flex-1">
                    <Bubble tail="top-4! translate-y-0!">
                      <div className="flex flex-wrap items-baseline gap-x-3 text-sm">
                        <span className="font-brand text-base font-bold">{m.nick}</span>
                        <span>{t("Denúncias: {n}", { n: m.reports })}</span>
                        {m.hidden && <span>{t("escondida do chat")}</span>}
                      </div>
                      <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-relaxed [overflow-wrap:anywhere]">{m.body}</p>
                    </Bubble>
                    <div className="mt-2 flex flex-wrap gap-2 pl-3">
                      <button type="button" className="btn btn-ghost" onClick={() => act("mod", "POST", { action: "approve", id: m.id })}>{t("Está tudo bem")}</button>
                      <ConfirmButton className="btn btn-danger" label={t("Apagar")} onConfirm={() => act("messages", "DELETE", { id: m.id })} />
                      <ConfirmButton className="btn btn-danger" label={t("Bloquear pessoa")} confirm={t("Bloquear e apagar tudo dela?")} onConfirm={() => act("mod", "POST", { action: "ban", id: m.id })} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {queue.banned.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="font-brand font-semibold">{t("Contas bloqueadas")}</h3>
            <ul className="mt-2 space-y-2">
              {queue.banned.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 text-sm">
                  {b.nick}
                  <ConfirmButton className="btn btn-ghost" label={t("Desbloquear")} onConfirm={() => act("mod", "POST", { action: "unban", id: b.id })} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}
