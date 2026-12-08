"use client";

import { createContext, useContext, useRef, useState } from "react";
import { PX, type PixelIcon } from "@/components/pixel-icons";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Basis = "estreia" | "reference-book";

const OPTIONS: [Basis, string, PixelIcon][] = [
  ["estreia", "Data de estreia", PX.sparkles],
  ["reference-book", "Reference Book", PX.bookmark],
];

const Ctx = createContext<{ basis: Basis; setBasis: (b: Basis) => void }>({ basis: "estreia", setBasis: () => {} });

export function YearBasisProvider({ initial, children }: { initial: Basis; children: React.ReactNode }) {
  const [basis, set] = useState<Basis>(initial);
  const setBasis = (b: Basis) => {
    set(b);
    const url = new URL(window.location.href);
    if (b === "estreia") url.searchParams.delete("criterio");
    else url.searchParams.set("criterio", b);
    window.history.replaceState(window.history.state, "", url);
  };
  return <Ctx.Provider value={{ basis, setBasis }}>{children}</Ctx.Provider>;
}

export function YearBasisPanel({ value, children, className }: { value: Basis; children: React.ReactNode; className?: string }) {
  const { basis } = useContext(Ctx);
  return <div hidden={basis !== value} className={cn("basis-in", className)}>{children}</div>;
}

export function YearBasisSwitch() {
  const { t } = useI18n();
  const { basis, setBasis } = useContext(Ctx);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = OPTIONS.findIndex(([v]) => v === basis);

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (index + step + OPTIONS.length) % OPTIONS.length;
    setBasis(OPTIONS[next][0]);
    refs.current[next]?.focus();
  };

  return (
    <div className="holo basis-switch">
      <div className="basis-switch-head" id="basis-switch-label">
        <span className="holo-led" aria-hidden="true" />
        {t("Classificar por")}
        <span className="basis-switch-code" aria-hidden="true">SORT.{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div role="radiogroup" aria-labelledby="basis-switch-label" className="basis-switch-track" onKeyDown={onKey} style={{ ["--i" as string]: index }}>
        <span className="basis-switch-thumb" aria-hidden="true" />
        {OPTIONS.map(([value, label, Icon], i) => (
          <button
            key={value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={basis === value}
            tabIndex={basis === value ? 0 : -1}
            onClick={() => setBasis(value)}
            className="basis-switch-option"
          >
            <span className="basis-switch-icon">
              <Icon size={16} aria-hidden="true" />
            </span>
            {t(label)}
          </button>
        ))}
      </div>
    </div>
  );
}
