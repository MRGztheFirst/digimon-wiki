"use client";

import Link from "@/components/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { PX } from "./pixel-icons";
import { ThemeToggle } from "./theme-toggle";
import { LanguageSelect } from "./language-select";
import { SearchBox } from "./search-box";
import { Logo, Wordmark } from "./logo";
import { ReportBadge, useReports } from "./mod-alert";
import { FEATURED, NAV, isActive, itemActive, type NavItem, type NavLink, type NavSection } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useI18n, useSitePathname } from "@/i18n/client";

const TOP = "group relative flex items-center whitespace-nowrap px-0.5 text-sm transition-colors focus-visible:outline-none";
const PILL = "flex h-8 items-center gap-1.5 rounded-full px-2 xl:px-3 transition-colors group-hover:bg-[color-mix(in_oklab,var(--holo)_9%,transparent)] group-focus-visible:ring-2 group-focus-visible:ring-primary";
const ICON_BTN = "btn btn-ghost h-9 w-9 p-0";

function Underline() {
  return <span aria-hidden="true" className="bar-lit absolute inset-x-3 -bottom-px h-0.5 rounded-full" />;
}

export function SiteHeader() {
  const pathname = useSitePathname();
  const { t } = useI18n();
  const reports = useReports();
  const chatLabel = (label: string) => (reports ? `${label} · ${t("Moderação: {n} para revisar", { n: reports })}` : label);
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
    <header className="site-bar holo sticky top-0 z-40 text-fg">
      <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 md:px-6 lg:gap-5">
        <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label={t("Digimon Database — início")}>
          <Logo />
          <Wordmark className="text-[15px] min-[400px]:text-[17px] sm:text-[19px] max-[479px]:[&>span]:hidden lg:max-xl:[&>span]:hidden" short />
        </Link>

        <nav ref={nav} className="hidden h-full items-stretch lg:flex" aria-label={t("Principal")}>
          {NAV.map((item) => {
            const active = itemActive(pathname, item);
            if (item.href && item.highlight) {
              const label = item.href === "/chat" ? chatLabel(t(item.label)) : t(item.label);
              return (
                <div key={item.label} className="flex items-center pl-2">
                  <Link
                    href={item.href}
                    aria-label={label}
                    title={label}
                    aria-current={active ? "page" : undefined}
                    className={cn("btn relative h-8 rounded-full px-2.5 xl:px-3", item.highlight === "solid" ? "btn-primary" : "btn-ghost", active && "border-[var(--holo)]")}
                  >
                    {item.icon && <item.icon />}
                    <span className={cn(item.highlight === "ghost" && "hidden xl:inline")}>{t(item.label)}</span>
                    {item.href === "/chat" && <ReportBadge count={reports} />}
                  </Link>
                </div>
              );
            }
            if (item.href)
              return (
                <Link key={item.label} href={item.href} aria-current={active ? "page" : undefined} className={cn(TOP, active ? "font-medium text-fg" : "text-muted hover:text-fg")}>
                  <span className={PILL}>
                    {item.icon && (
                      <span className="hidden text-primary xl:flex">
                        <item.icon />
                      </span>
                    )}
                    {t(item.label)}
                  </span>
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
                  className={cn(TOP, active ? "font-medium text-fg" : "text-muted hover:text-fg", open && "text-fg")}
                >
                  <span className={cn(PILL, "xl:pr-2.5", open && "bg-[color-mix(in_oklab,var(--holo)_9%,transparent)]")}>
                    {t(item.label)}
                    <ChevronDown size={14} aria-hidden="true" className={cn("opacity-60 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
                  </span>
                  {active && <Underline />}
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
          <Link href="/chat" aria-label={chatLabel(t("Chat da comunidade"))} title={chatLabel(t("Chat da comunidade"))} className="btn btn-primary relative h-9 w-9 rounded-[8px] p-0 lg:hidden">
            <PX.chat />
            <ReportBadge count={reports} />
          </Link>
          <Link
            href="/apoiar"
            aria-label={t("Apoiar o site")}
            title={t("Apoiar o site")}
            className={cn(ICON_BTN, "max-[539px]:hidden lg:hidden")}
          >
            <PX.support />
          </Link>
          <LanguageSelect />
          <ThemeToggle />
          <button
            type="button"
            className={cn(ICON_BTN, "lg:hidden")}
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
  const layout = (s: NavSection) => s.layout ?? "list";
  const column = (s: NavSection) => (sections.length === 1 ? (layout(s) === "grid" ? "34rem" : "24rem") : layout(s) === "chips" ? "13rem" : "20rem");
  return (
    <div className="absolute left-0 top-full z-50 pt-2">
      <div
        className="card fade-in grid gap-x-2 rounded-[10px] p-2 text-fg shadow-xl shadow-black/25 [--wire-hi:none] [--wire:none]"
        style={{ gridTemplateColumns: sections.map(column).join(" ") }}
      >
        {sections.map((s, i) => (
          <div key={i} className={cn(i > 0 && "border-l border-line pl-2")}>
            {s.title && <div className="px-2.5 pb-1.5 pt-2 font-mono text-[10.5px] uppercase tracking-wider text-muted">{t(s.title)}</div>}
            <ul className={cn("grid", layout(s) === "grid" && "grid-cols-2")}>
              {s.links.map((l) => (
                <li key={l.href}>
                  <PanelLink link={l} compact={layout(s) === "chips"} active={isActive(pathname, l.href) && !(l.href === "/universos" && pathname.startsWith("/universos/comparar"))} />
                </li>
              ))}
            </ul>
          </div>
        ))}
        {item.footer && (
          <div className="mt-2 flex items-center gap-2 border-t border-line px-1.5 pb-1.5 pt-2.5 text-xs" style={{ gridColumn: "1 / -1" }}>
            {item.footer.map((l) => (
              <Link key={l.href} href={l.href} aria-current={isActive(pathname, l.href) ? "page" : undefined} className="flex items-center gap-2 rounded-full px-3 py-2 text-muted transition-colors hover:bg-[color-mix(in_oklab,var(--holo)_8%,transparent)] hover:text-fg">
                <l.icon />
                {t(l.label)}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PanelLink({ link, active, compact }: { link: NavLink; active: boolean; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <Link
      href={link.href}
      aria-current={active ? "page" : undefined}
      title={compact ? t(link.description) : undefined}
      className={cn("group flex gap-3 rounded-[8px] transition-colors hover:bg-[color-mix(in_oklab,var(--holo)_8%,transparent)] focus-visible:bg-[color-mix(in_oklab,var(--holo)_8%,transparent)]", compact ? "items-center p-2" : "items-start p-2.5")}
    >
      <span className={cn("grid shrink-0 place-items-center rounded-[8px] transition-colors", compact ? "h-8 w-8" : "h-9 w-9", active ? "bg-primary text-primary-fg" : "bg-primary/10 text-primary group-hover:bg-primary/15")} aria-hidden="true">
        <link.icon />
      </span>
      <span className="min-w-0">
        <span className={cn("block text-sm font-medium leading-tight", active && "text-primary")}>{t(link.label)}</span>
        {!compact && <span className="mt-0.5 block text-xs leading-snug text-muted">{t(link.description)}</span>}
      </span>
    </Link>
  );
}

function MobileMenu({ pathname }: { pathname: string }) {
  const { t } = useI18n();
  const featured = new Set(FEATURED.map((l) => l.href));
  const groups = NAV.filter((item) => item.sections).map((item) => ({
    label: item.label,
    links: [...(item.sections ?? []).flatMap((s) => s.links), ...(item.footer ?? [])].filter((l) => !featured.has(l.href)),
  })).sort((a, b) => a.links.length - b.links.length);
  const row = (active: boolean) => cn("flex items-center gap-3 rounded-[8px] px-2 py-2 text-[15px] transition-colors hover:bg-[color-mix(in_oklab,var(--holo)_8%,transparent)]", active ? "font-semibold text-primary" : "text-fg");
  return (
    <div className="holo max-h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain border-t border-line bg-bg px-4 pb-6 pt-3 lg:hidden">
      <div className="mb-3 md:hidden">
        <SearchBox compact placeholder={t("Buscar Digimon, golpes...")} />
      </div>
      <nav aria-label={t("Principal (móvel)")}>
        <ul className="grid grid-cols-2 gap-2">
          {FEATURED.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <li key={l.href} className="card">
                <Link href={l.href} aria-current={active ? "page" : undefined} className="flex h-full flex-col gap-2.5 p-3.5">
                  <span className={cn("grid h-9 w-9 place-items-center rounded-[8px]", active ? "bg-primary text-primary-fg" : "bg-primary/10 text-primary")} aria-hidden="true">
                    <l.icon />
                  </span>
                  <span className="text-sm font-semibold leading-tight">{t(l.label)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {groups.map((g) => (
          <div key={g.label} className="mt-5">
            <div className="px-2 pb-1 font-mono text-[10.5px] uppercase tracking-wider text-muted">{t(g.label)}</div>
            <ul className="grid gap-x-4 sm:grid-cols-2">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} aria-current={isActive(pathname, l.href) ? "page" : undefined} className={row(isActive(pathname, l.href))}>
                    <l.icon className="text-muted" />
                    {t(l.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Link href="/chat" aria-current={isActive(pathname, "/chat") ? "page" : undefined} className="btn btn-ghost h-11 rounded-full">
            <PX.chat />
            {t("Chat")}
          </Link>
          <Link href="/apoiar" className="btn btn-ghost h-11 rounded-full">
            <PX.support />
            {t("Apoiar o site")}
          </Link>
        </div>
      </nav>
    </div>
  );
}
