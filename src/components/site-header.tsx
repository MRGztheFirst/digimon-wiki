"use client";

import Link from "@/components/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, HandHeart, Menu, X } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { LanguageSelect } from "./language-select";
import { SearchBox } from "./search-box";
import { Logo, Wordmark } from "./logo";
import { NAV, isActive, itemActive, type NavItem, type NavLink } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useI18n, useSitePathname } from "@/i18n/client";

const TOP = "relative flex items-center gap-1 whitespace-nowrap px-2 text-sm transition-colors";

function Underline({ menu }: { menu?: boolean }) {
  return <span aria-hidden="true" className={cn("absolute bottom-0 left-2 h-0.5 bg-white", menu ? "right-[26px]" : "right-2")} />;
}

export function SiteHeader() {
  const pathname = useSitePathname();
  const { t } = useI18n();
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const search = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setMobile(false);
    setMenu(null);
  }, [pathname]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      const field = search.current?.querySelector("input");
      if (field && ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing))) {
        e.preventDefault();
        field.focus();
      } else if (e.key === "Escape") setMenu(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!menu) return;
    function away(e: PointerEvent) {
      if (!nav.current?.contains(e.target as Node)) setMenu(null);
    }
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [menu]);

  if (pathname.startsWith("/admin")) return null;

  const hover = (label: string | null) => (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (label) setMenu(label);
    else timer.current = setTimeout(() => setMenu(null), 140);
  };

  return (
    <header className="sticky top-0 z-40 bg-bar text-bar-fg shadow-[0_1px_0_rgba(0,0,0,.12)]">
      <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 md:px-6 lg:gap-5">
        <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label={t("Digimon Database — início")}>
          <Logo onBar />
          <Wordmark className="text-[15px] min-[400px]:text-[17px] sm:text-[19px]" short />
        </Link>

        <nav ref={nav} className="hidden h-full items-stretch lg:flex" aria-label={t("Principal")}>
          {NAV.map((item) => {
            const active = itemActive(pathname, item);
            if (item.href && item.highlight)
              return (
                <div key={item.label} className="flex items-center pl-2">
                  <Link
                    href={item.href}
                    aria-label={t(item.label)}
                    title={t(item.label)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-sm font-medium transition-colors xl:px-3",
                      active ? "border-white bg-white text-bar" : "border-white/35 bg-white/10 text-white hover:border-white/70 hover:bg-white/20",
                    )}
                  >
                    {item.icon && <item.icon size={15} aria-hidden="true" />}
                    <span className="hidden xl:inline">{t(item.label)}</span>
                  </Link>
                </div>
              );
            if (item.href)
              return (
                <Link key={item.label} href={item.href} className={cn(TOP, active ? "font-medium text-white" : "text-white/75 hover:text-white")}>
                  {t(item.label)}
                  {active && <Underline />}
                </Link>
              );
            const open = menu === item.label;
            return (
              <div key={item.label} className="relative flex" onPointerEnter={hover(item.label)} onPointerLeave={hover(null)}>
                <button
                  type="button"
                  onClick={() => setMenu(open ? null : item.label)}
                  aria-expanded={open}
                  aria-haspopup="true"
                  className={cn(TOP, active ? "font-medium text-white" : "text-white/75 hover:text-white", open && "text-white")}
                >
                  {t(item.label)}
                  <ChevronDown size={14} aria-hidden="true" className={cn("opacity-70 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
                  {active && <Underline menu />}
                </button>
                {open && <MenuPanel item={item} pathname={pathname} />}
              </div>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {pathname !== "/" && (
            <div ref={search} className="hidden w-56 md:block lg:w-36 xl:w-72">
              <SearchBox compact placeholder={t("Buscar Digimon, golpes...")} menuClassName="right-0 w-[min(26rem,calc(100vw-2rem))]" />
            </div>
          )}
          <Link
            href="/apoiar"
            aria-label={t("Apoiar o site")}
            title={t("Apoiar o site")}
            className="btn h-9 w-9 border-white/25 p-0 text-white hover:border-white/60 max-[429px]:hidden lg:hidden"
          >
            <HandHeart size={17} aria-hidden="true" />
          </Link>
          <LanguageSelect onBar />
          <ThemeToggle onBar />
          <button
            type="button"
            className="btn h-9 w-9 border-white/25 p-0 text-white hover:border-white/60 lg:hidden"
            onClick={() => setMobile((o) => !o)}
            aria-label={mobile ? t("Fechar menu") : t("Abrir menu")}
            aria-expanded={mobile}
          >
            {mobile ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>
      </div>

      {mobile && <MobileMenu pathname={pathname} />}
    </header>
  );
}

function MenuPanel({ item, pathname }: { item: NavItem; pathname: string }) {
  const { t } = useI18n();
  const sections = item.sections ?? [];
  const wide = sections.some((s) => s.links.length > 3);
  return (
    <div className="absolute left-0 top-full z-50 pt-2">
      <div
        className={cn(
          "card fade-in grid gap-2 rounded-[10px] p-2 text-fg shadow-xl shadow-black/25 [--wire-hi:none] [--wire:none]",
          sections.length > 1 && (wide ? "w-[44rem]" : "w-[36rem] grid-cols-2"),
          sections.length === 1 && "w-80",
        )}
        style={sections.length > 1 && wide ? { gridTemplateColumns: sections.map((s) => (s.links.length > 3 ? "minmax(0,1fr)" : "15rem")).join(" ") } : undefined}
      >
        {sections.map((s, i) => (
          <div key={i} className={cn(i > 0 && "border-l border-line pl-2")}>
            {s.title && <div className="px-2.5 pb-1 pt-2 font-mono text-[10.5px] uppercase tracking-wider text-muted">{t(s.title)}</div>}
            <ul className={cn(s.links.length > 3 && "grid grid-cols-2")}>
              {s.links.map((l) => (
                <li key={l.href}>
                  <PanelLink link={l} active={isActive(pathname, l.href) && !(l.href === "/universos" && pathname.startsWith("/universos/comparar"))} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function PanelLink({ link, active }: { link: NavLink; active: boolean }) {
  const { t } = useI18n();
  return (
    <Link href={link.href} aria-current={active ? "page" : undefined} className="group flex items-start gap-3 rounded-[8px] p-2.5 transition-colors hover:bg-[color-mix(in_oklab,var(--holo)_8%,transparent)] focus-visible:bg-[color-mix(in_oklab,var(--holo)_8%,transparent)]">
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-[8px] transition-colors", active ? "bg-primary text-primary-fg" : "bg-primary/10 text-primary group-hover:bg-primary/15")} aria-hidden="true">
        <link.icon size={17} />
      </span>
      <span className="min-w-0">
        <span className={cn("block text-sm font-medium leading-tight", active && "text-primary")}>{t(link.label)}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted">{t(link.description)}</span>
      </span>
    </Link>
  );
}

function MobileMenu({ pathname }: { pathname: string }) {
  const { t } = useI18n();
  return (
    <div className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-white/15 bg-bar px-4 pb-5 pt-3 lg:hidden">
      <div className="mb-1 md:hidden">
        <SearchBox compact placeholder={t("Buscar Digimon, golpes...")} />
      </div>
      <nav aria-label={t("Principal (móvel)")}>
        {NAV.map((item) => (
          <div key={item.label} className="border-b border-white/15 py-3 last:border-0">
            {item.href ? (
              <Link href={item.href} className={cn("flex items-center gap-3 py-1.5 text-[15px] text-white", isActive(pathname, item.href) && "font-semibold")}>
                {item.icon && <item.icon size={17} aria-hidden="true" className="text-white/70" />}
                {t(item.label)}
              </Link>
            ) : (
              <>
                <div className="pb-1 font-mono text-[10.5px] uppercase tracking-wider text-white/60">{t(item.label)}</div>
                <ul className="grid gap-x-4 sm:grid-cols-2">
                  {(item.sections ?? []).flatMap((s) => s.links).map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className={cn("flex items-center gap-3 py-1.5 text-[15px] text-white", isActive(pathname, l.href) && "font-semibold")}>
                        <l.icon size={17} aria-hidden="true" className="shrink-0 text-white/70" />
                        {t(l.label)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ))}
      </nav>
    </div>
  );
}
