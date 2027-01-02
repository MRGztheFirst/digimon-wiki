"use client";

import { useEffect, useState } from "react";

const FLAG = "chat-mod";
const EVENT = "chat-mod-count";

// O painel de moderação só aparece para o dono. Ele liga o aviso neste navegador, e mais ninguém faz a consulta.
export function announceReports(n: number) {
  try {
    localStorage.setItem(FLAG, "1");
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT, { detail: n }));
}

export const isModerator = () => {
  try {
    return localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
};

export function useReports() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const check = async () => {
      if (document.hidden || !isModerator()) return;
      try {
        const res = await fetch("/api/chat/mod?count=1", { cache: "no-store" });
        if (res.ok) return setCount((await res.json()).count);
        if (res.status === 401 || res.status === 404) {
          localStorage.removeItem(FLAG);
          setCount(0);
        }
      } catch {}
    };
    const update = (e: Event) => setCount((e as CustomEvent<number>).detail);
    check();
    const timer = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener(EVENT, update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener(EVENT, update);
    };
  }, []);

  return count;
}

export function ReportBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute -right-1.5 -top-1.5 z-10 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 font-sans text-[11px] font-bold leading-none text-white ring-2 ring-bg">
      {count > 9 ? "9+" : count}
    </span>
  );
}
