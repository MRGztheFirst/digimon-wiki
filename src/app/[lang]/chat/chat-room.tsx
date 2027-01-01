"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Ban, Check, Flag as ReportIcon, Trash2 } from "lucide-react";
import { Flag } from "@/components/flag";
import { LocaleMenu } from "@/components/language-select";
import { useI18n } from "@/i18n/client";
import { LOCALES, LOCALE_INFO, isLocale, type Locale } from "@/i18n/config";
import type { Partner } from "@/lib/chat/partners";
import { cn } from "@/lib/utils";
import { Account } from "./account";
import { call, errorText, type Me, type Message } from "./api";
import { Bubble, Portrait } from "@/components/pixel-bubble";
import { ConfirmButton } from "./confirm-button";
import { JoinForm } from "./join-form";
import { ModPanel } from "./mod-panel";

const POLL_MS = 4000;
const COOLDOWN_S = 90;
const MAX = 500;
const FILTER_KEY = "chat-lang";
const ICON_ACTION = "inline-flex min-h-7 min-w-7 items-center justify-center gap-1.5 rounded text-xs text-muted transition-colors hover:text-fg";

type Filter = Locale | "all";
type Page = { messages: Message[]; more: boolean };
type Open = Extract<Me, { enabled: true }>;
type User = Extract<Me, { state: "user" }>;

const tint = (color: string) => ({ "--c": color }) as React.CSSProperties;

export function ChatRoom({ partners }: { partners: Partner[] }) {
  const { t, locale } = useI18n();
  const [me, setMe] = useState<Me | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [more, setMore] = useState(false);
  const [offline, setOffline] = useState(false);
  const [notice, setNotice] = useState("");
  const [reported, setReported] = useState<number[]>([]);
  const rev = useRef(0);
  const newest = useRef(0);
  const list = useRef<HTMLOListElement>(null);
  const pinned = useRef(true);
  const keepFrom = useRef<number | null>(null);
  const shown = useRef<Filter>("all");

  const loadMe = useCallback(async () => {
    const r = await call<Me>("me");
    if (r.ok) setMe(r);
    else setOffline(true);
  }, []);

  const loadMessages = useCallback(async () => {
    const asked = shown.current;
    const r = await call<Partial<Page> & { rev: number }>(`messages?rev=${rev.current}&lang=${asked}`);
    if (asked !== shown.current) return;
    if (!r.ok) return setOffline(true);
    setOffline(false);
    const latest = r.messages;
    if (!latest) return;
    const from = latest[0]?.id ?? 0;
    // Se entraram mais de 50 mensagens desde a última busca, recomeça a lista para não deixar um buraco no meio.
    const gap = rev.current === 0 || !r.more || from > newest.current;
    rev.current = r.rev;
    newest.current = latest.at(-1)?.id ?? 0;
    setMessages((old) => (gap ? latest : [...(old ?? []).filter((m) => m.id < from), ...latest]));
    if (gap) setMore(!!r.more);
  }, []);

  const show = useCallback((next: Filter) => {
    shown.current = next;
    rev.current = 0;
    pinned.current = true;
    setFilter(next);
    setMessages(null);
    setMore(false);
  }, []);

  useEffect(() => {
    if (location.hash === "#login-falhou") {
      setNotice("Não deu para entrar com o Google. Tente de novo.");
      history.replaceState(null, "", "#chat");
    }
    try {
      const saved = localStorage.getItem(FILTER_KEY);
      if (isLocale(saved)) show(saved);
    } catch {}
    loadMe();
  }, [loadMe, show]);

  const enabled = me?.enabled;
  useEffect(() => {
    if (!enabled) return;
    const tick = () => void (!document.hidden && loadMessages());
    tick();
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled, loadMessages]);

  const user = me?.enabled && me.state === "user" ? me : null;

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    if (keepFrom.current !== null) {
      el.scrollTop = el.scrollHeight - keepFrom.current;
      keepFrom.current = null;
    } else if (pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages, user?.nick]);

  function choose(next: Filter) {
    if (next === filter) return;
    try {
      localStorage.setItem(FILTER_KEY, next);
    } catch {}
    show(next);
    loadMessages();
  }

  async function loadOlder() {
    const el = list.current;
    const asked = shown.current;
    if (!messages?.length || !el) return;
    const r = await call<Page>(`messages?before=${messages[0].id}&lang=${asked}`);
    if (asked !== shown.current) return;
    if (!r.ok) return setNotice(errorText(r.error));
    keepFrom.current = el.scrollHeight - el.scrollTop;
    setMessages((old) => [...r.messages.filter((m) => m.id < (old?.[0]?.id ?? Infinity)), ...(old ?? [])]);
    setMore(r.more);
  }

  async function act(path: string, method: string, body: object) {
    const r = await call(path, method, body);
    setNotice(r.ok ? "" : errorText(r.error));
    if (!r.ok && r.error === "login") await loadMe();
    await loadMessages();
    return r.ok;
  }

  const byslug = useMemo(() => new Map(partners.map((p) => [p.slug, p])), [partners]);
  const format = useMemo(() => {
    const lang = LOCALE_INFO[locale].htmlLang;
    const hour = new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit" });
    const day = new Intl.DateTimeFormat(lang, { dateStyle: "long" });
    return { hour: (at: number) => hour.format(at), day: (at: number) => day.format(at) };
  }, [locale]);

  if (me && !me.enabled) return <p className="px-room holo rounded-[10px] border border-line p-6 text-muted">{t("O chat ainda não está aberto. Volte em breve.")}</p>;

  const today = format.day(Date.now());

  return (
    <section id="chat" className="scroll-mt-20 space-y-3" aria-label={t("Chat")}>
      {user?.owner && <ModPanel partners={partners} onChange={loadMessages} />}

      <div className="holo overflow-hidden rounded-[10px] border border-[color-mix(in_oklab,var(--holo)_35%,var(--line))]">
        <div className="flex items-center gap-2 border-b border-line bg-surface p-2">
          <div role="group" aria-label={t("Filtrar por idioma")} className="scroll-slim flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {(["all", ...LOCALES] as const).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={filter === l}
                onClick={() => choose(l)}
                className={cn("flex h-9 shrink-0 items-center gap-2 rounded-[6px] px-2.5 font-brand text-sm font-semibold transition-colors sm:px-3", filter === l ? "bg-primary text-primary-fg" : "text-muted hover:bg-surface-2 hover:text-fg")}
              >
                {l !== "all" && <Flag locale={l} className="h-3.5 w-5" />}
                {l === "all" ? t("Todos") : <><span className="sm:hidden">{LOCALE_INFO[l].short}</span><span className="hidden sm:inline">{LOCALE_INFO[l].label}</span></>}
              </button>
            ))}
          </div>
          {user && (
            <Account user={user} partners={partners} onDeleted={() => setNotice("Conta apagada. Só as suas mensagens foram removidas.")} onRefresh={async () => { await loadMe(); await loadMessages(); }} />
          )}
        </div>

        <ol
          ref={list}
          tabIndex={0}
          aria-label={t("Mensagens")}
          onScroll={(e) => {
            const el = e.currentTarget;
            pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          }}
          className="px-room scroll-slim h-[clamp(18rem,calc(100dvh-27rem),40rem)] space-y-5 overflow-y-auto overscroll-contain px-3 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-5"
        >
          {more && (
            <li className="text-center">
              <button type="button" className="btn btn-ghost" onClick={loadOlder}>{t("Ver mensagens anteriores")}</button>
            </li>
          )}
          {messages === null && <li className="text-sm text-muted">{offline ? t("Sem conexão com o chat. Tentando de novo...") : t("Carregando mensagens...")}</li>}
          {messages?.length === 0 && (
            <li className="flex h-full flex-col items-center justify-center gap-4 text-center" style={tint("var(--holo)")}>
              <span className="flex" aria-hidden="true">
                {["patamon", "agumon", "gomamon"].map((slug) => <Portrait key={slug} slug={slug} sizes="72px" className="-mx-1 h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem]" />)}
              </span>
              <span className="max-w-xs font-brand text-lg font-semibold">{filter === "all" ? t("Ninguém escreveu ainda. Mande a primeira mensagem!") : t("Ninguém escreveu neste idioma ainda.")}</span>
            </li>
          )}
          {messages?.map((m, i) => {
            const mine = user?.nick === m.nick;
            const partner = byslug.get(m.partner) ?? partners[0];
            const day = format.day(m.at);
            const newDay = i === 0 || format.day(messages[i - 1].at) !== day;
            return (
              <li key={m.id} style={tint(partner.color)}>
                {newDay && <div className="mb-5 flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{day === today ? t("Hoje") : day}</div>}
                <div className={cn("flex items-start gap-1.5", mine && "flex-row-reverse")}>
                  <Portrait slug={partner.slug} name={partner.name} className="h-12 w-12 sm:h-14 sm:w-14" />
                  <div className={cn("flex min-w-0 max-w-[min(34rem,calc(100%-3.5rem))] flex-col", mine && "items-end")}>
                    <Bubble side={mine ? "right" : "left"} tail="top-4! translate-y-0!">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span className="font-brand font-bold" style={{ color: "color-mix(in oklab, var(--c) 55%, var(--fg))" }}>{m.nick}</span>
                        {m.owner && <span className="rounded-[3px] bg-primary px-1.5 font-brand text-xs font-semibold text-primary-fg">{t("criador do site")}</span>}
                      </div>
                      <p lang={LOCALE_INFO[m.lang].htmlLang} className="mt-0.5 whitespace-pre-wrap text-[15px] leading-relaxed [overflow-wrap:anywhere]">{m.body}</p>
                    </Bubble>
                    <div className={cn("flex min-h-7 items-center gap-2 px-3 text-xs text-muted", mine && "flex-row-reverse")}>
                      <time dateTime={new Date(m.at).toISOString()}>{format.hour(m.at)}</time>
                      {filter === "all" && <span title={LOCALE_INFO[m.lang].label}><Flag locale={m.lang} className="h-2.5 w-3.5" /></span>}
                      {user && (mine || user.owner) && <ConfirmButton className={ICON_ACTION} icon={<Trash2 size={14} aria-hidden="true" />} label={t("Apagar")} onConfirm={() => act("messages", "DELETE", { id: m.id })} />}
                      {user?.owner && !mine && <ConfirmButton className={ICON_ACTION} icon={<Ban size={14} aria-hidden="true" />} label={t("Bloquear pessoa")} confirm={t("Bloquear e apagar tudo dela?")} onConfirm={() => act("mod", "POST", { action: "ban", id: m.id })} />}
                      {user && !mine && !user.owner && !m.owner && !user.banned && (reported.includes(m.id) ? (
                        <span role="status" className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400"><Check size={14} aria-hidden="true" />{t("Denúncia enviada. Obrigado por avisar.")}</span>
                      ) : (
                        <ConfirmButton className={ICON_ACTION} icon={<ReportIcon size={14} aria-hidden="true" />} label={t("Denunciar")} confirm={t("Denunciar mesmo?")} onConfirm={async () => { if (await act("report", "POST", { id: m.id })) setReported((old) => [...old, m.id]); }} />
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="border-t border-line bg-surface p-3 sm:p-5">
          <p role="status" className="mb-3 text-sm font-medium empty:hidden">{offline && messages ? t("Sem conexão com o chat. Tentando de novo...") : notice && t(notice)}</p>
          {me?.enabled && (
            <Entry
              me={me}
              partners={partners}
              filter={filter}
              onRefresh={loadMe}
              onSent={async (lang) => {
                pinned.current = true;
                if (filter !== "all" && filter !== lang) choose(lang);
                else await loadMessages();
              }}
            />
          )}
          {!me && <p className="text-sm text-muted">{offline ? t("Sem conexão com o chat. Recarregue a página.") : t("Carregando...")}</p>}
        </div>
      </div>

    </section>
  );
}

type EntryProps = { partners: Partner[]; filter: Filter; onRefresh: () => Promise<void>; onSent: (lang: Locale) => Promise<void> };

function Entry({ me, ...props }: EntryProps & { me: Open }) {
  const { t, locale } = useI18n();
  const { partners, onRefresh } = props;
  if (me.state !== "anon" && me.banned) return <p className="text-sm">{t(errorText("banned"))}</p>;
  if (me.state === "user") return <Composer user={me} {...props} />;
  if (me.state === "pending")
    return <JoinForm partners={partners} onDone={onRefresh} onLeave={async () => { await call("logout", "POST"); await onRefresh(); }} />;
  const open = me.google || me.dev;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div>
        <p className="font-brand text-lg font-semibold">{open ? t("Entre, escolha um parceiro e converse") : t("Por enquanto o chat está aberto só para leitura.")}</p>
        {open && <p className="mt-0.5 text-sm text-muted">{t("Seu nome, e-mail e foto do Google não aparecem aqui.")}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {me.google && (
          <a href={`/api/chat/login?lang=${locale}`} className="inline-flex h-11 items-center gap-2.5 rounded-[6px] border border-[#747775] bg-white px-4 text-sm font-medium text-[#1f1f1f] transition-colors hover:bg-[#f2f2f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <GoogleMark />
            {t("Entrar com o Google")}
          </a>
        )}
        {me.dev && (
          <button type="button" className="btn btn-primary h-11 px-5" onClick={async () => { await call("dev", "POST"); await onRefresh(); }}>
            {t("Entrar como teste")}
          </button>
        )}
      </div>
    </div>
  );
}

function Composer({ user, partners, filter, onRefresh, onSent }: EntryProps & { user: User }) {
  const { t, locale } = useI18n();
  const [body, setBody] = useState("");
  const [lang, setLang] = useState<Locale>(filter === "all" ? locale : filter);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(() => Date.now() + user.wait);
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  const waiting = left > 0;
  const size = [...body].length;
  const partner = partners.find((p) => p.slug === user.partner) ?? partners[0];

  useEffect(() => {
    if (filter !== "all") setLang(filter);
  }, [filter]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [waiting]);

  const hold = (ms: number) => {
    setNow(Date.now());
    setUntil(Date.now() + ms);
  };

  async function send() {
    if (busy || waiting || !body.trim()) return;
    setBusy(true);
    setError("");
    const r = await call<{ wait: number }>("messages", "POST", { body, lang });
    setBusy(false);
    if (r.ok) {
      setBody("");
      hold(r.wait);
      await onSent(lang);
      return;
    }
    setError(r.error);
    if (r.wait) hold(r.wait);
    if (r.error === "login" || r.error === "banned") await onRefresh();
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-start gap-1.5" style={tint(partner.color)}>
      <Portrait slug={partner.slug} name={partner.name} sizes="72px" className="hidden h-[4.5rem] w-[4.5rem] sm:block" />
      <div className="min-w-0 flex-1">
        <label htmlFor="chat-body" className="sr-only">{t("Sua mensagem")}</label>
        <div className="px-cut px-edge focus-within:[--c:var(--primary)]">
          <textarea
            id="chat-body"
            className="px-cut block min-h-[4.5rem] w-full resize-y bg-bg px-4 py-3 text-[15px] leading-relaxed placeholder:text-muted focus:outline-none"
            rows={2}
            value={body}
            placeholder={t("Escreva sua mensagem")}
            aria-invalid={!!error}
            aria-describedby="chat-help"
            onChange={(e) => { setBody(e.target.value); setError(""); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) {
                e.preventDefault();
                send();
              }
            }}
          />
        </div>
        {error && <p role="alert" className="mt-1.5 text-sm text-red-600 dark:text-red-400">{t(errorText(error))}</p>}
        <div className="mt-2.5 flex items-center gap-3">
          <LocaleMenu value={lang} title={t("Idioma da mensagem")} onPick={setLang} up full className="shrink-0" />
          <span id="chat-help" className="min-w-0 flex-1 text-right text-xs text-muted">
            {size > 0 ? <span className={size > MAX ? "font-semibold text-red-600 dark:text-red-400" : undefined}>{size}/{MAX}</span> : !user.owner && <span className="hidden sm:inline">{t("Uma mensagem a cada 90 segundos.")}</span>}
          </span>
          <button
            className="relative h-11 min-w-32 shrink-0 cursor-pointer overflow-hidden rounded-[6px] bg-primary px-5 font-brand font-semibold tabular-nums text-primary-fg transition-opacity disabled:cursor-not-allowed data-[off=true]:opacity-50 data-[wait=true]:bg-surface-2 data-[wait=true]:text-fg"
            data-wait={waiting}
            data-off={!waiting && (busy || size > MAX || !body.trim())}
            disabled={busy || waiting || size > MAX || !body.trim()}
          >
            {waiting && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-full origin-left bg-primary/35 transition-transform duration-500 ease-linear" style={{ transform: `scaleX(${1 - Math.min(1, left / COOLDOWN_S)})` }} />}
            <span className="relative">{waiting ? t("Espere {n} s", { n: left }) : t("Enviar")}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
