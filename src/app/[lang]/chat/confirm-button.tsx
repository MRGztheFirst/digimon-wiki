"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

// O primeiro clique pede confirmação; o segundo executa. Volta ao normal depois de 4 segundos.
export function ConfirmButton({ label, icon, confirm, onConfirm, className }: { label: string; icon?: React.ReactNode; confirm?: string; onConfirm: () => void; className?: string }) {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      aria-label={icon && !armed ? label : undefined}
      title={icon ? label : undefined}
      className={cn(className, armed && "font-semibold !text-red-600 dark:!text-red-400")}
      onClick={() => {
        setArmed(!armed);
        if (armed) onConfirm();
      }}
    >
      {icon}
      {armed ? (confirm ?? t("Confirmar?")) : !icon && label}
    </button>
  );
}
