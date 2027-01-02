"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isModerator } from "./mod-alert";

const PAGES = /^(\/(en|ja))?\/(digimon|linhas|universos|rota|time)\/./;

// As páginas saem prontas do cache, então o servidor não vê a visita: quem avisa é o navegador.
export function ViewCounter() {
  const pathname = usePathname();
  useEffect(() => {
    const page = window.location.pathname;
    if (!PAGES.test(page) || isModerator()) return;
    // Ignora quem só passa pela página.
    const timer = setTimeout(() => navigator.sendBeacon?.("/api/visita", page), 2000);
    return () => clearTimeout(timer);
  }, [pathname]);
  return null;
}
