"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Check, ChevronDown } from "lucide-react";
import { LOCALES, LOCALE_COOKIE, LOCALE_INFO, localizePath, type Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { Flag } from "./flag";

export function LanguageSelect({ onBar = false, className }: { onBar?: boolean; className?: string }) {
  const { locale, t } = useI18n();
  const [pending, startTransition] = useTransition();

  function change(next: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = LOCALE_INFO[next].htmlLang;
    const { pathname, search, hash } = window.location;
    startTransition(() => window.location.assign(localizePath(pathname, next) + search + hash));
  }

  return <LocaleMenu value={locale} title={t("Idioma do site")} onPick={change} disabled={pending} onBar={onBar} className={className} />;
}

type Props = { value: Locale; title: string; onPick: (next: Locale) => void; up?: boolean; full?: boolean; disabled?: boolean; onBar?: boolean; className?: string };

export function LocaleMenu({ value, title, onPick, up, full, disabled, onBar, className }: Props) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    items.current[LOCALES.indexOf(value)]?.focus();
    function away(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open, value]);

  function close(refocus = true) {
    setOpen(false);
    if (refocus) button.current?.focus();
  }

  function change(next: Locale) {
    close();
    if (next !== value) onPick(next);
  }

  function onMenuKey(e: React.KeyboardEvent) {
    const list = items.current;
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const go = (i: number) => list[(i + list.length) % list.length]?.focus();
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") return close(false);
    else return;
    e.preventDefault();
  }

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${title}: ${LOCALE_INFO[value].label}`}
        title={title}
        className={cn(
          "btn h-9 gap-2 px-2.5",
          onBar ? "border-white/25 text-white hover:border-white/60" : "btn-ghost",
          open && (onBar ? "border-white/60" : "border-fg"),
          disabled && "opacity-70",
        )}
      >
        <Flag locale={value} className="h-3.5 w-5" />
        <span className={full ? "text-sm" : "hidden font-mono text-xs font-medium sm:inline"}>{full ? LOCALE_INFO[value].label : LOCALE_INFO[value].short}</span>
        <ChevronDown size={14} aria-hidden="true" className={cn("-ml-0.5 hidden opacity-70 transition-transform min-[400px]:block motion-reduce:transition-none", open !== !!up && "rotate-180")} />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={title}
          onKeyDown={onMenuKey}
          className={cn("card fade-in absolute z-50 w-48 rounded-[10px] p-1.5 text-fg shadow-xl shadow-black/25 [--wire-hi:none] [--wire:none]", up ? "bottom-full left-0 mb-2" : "right-0 top-full mt-2")}
        >
          <p className="px-2.5 pb-1.5 pt-1.5 font-mono text-[10.5px] uppercase tracking-wider text-muted" aria-hidden="true">
            {title}
          </p>
          {LOCALES.map((l, i) => {
            const current = l === value;
            return (
              <button
                key={l}
                ref={(el) => {
                  items.current[i] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={current}
                tabIndex={-1}
                lang={LOCALE_INFO[l].htmlLang}
                onClick={() => change(l)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-[8px] px-2.5 py-2 text-left text-sm outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--holo)_8%,transparent)] focus:bg-[color-mix(in_oklab,var(--holo)_8%,transparent)]",
                  current && "font-medium text-primary",
                )}
              >
                <Flag locale={l} className="h-[15px] w-[22px]" />
                <span className="flex-1">{LOCALE_INFO[l].label}</span>
                {current && <Check size={15} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
