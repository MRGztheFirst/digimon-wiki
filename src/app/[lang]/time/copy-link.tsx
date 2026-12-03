"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { useI18n } from "@/i18n/client";

export function CopyLink({ label }: { label?: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost h-8 px-3 text-[13px]"
      onClick={async () => {
        await navigator.clipboard.writeText(window.location.href);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? <Check size={14} aria-hidden="true" /> : <Link2 size={14} aria-hidden="true" />}
      <span aria-live="polite">{done ? t("Link copiado") : label ?? t("Copiar link do time")}</span>
    </button>
  );
}
