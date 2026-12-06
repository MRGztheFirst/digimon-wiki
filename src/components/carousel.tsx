"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/client";

export function Carousel({
  title,
  children,
}: {
  title?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setEdges({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const go = (dir: 1 | -1) =>
    ref.current?.scrollBy({
      left: dir * ref.current.clientWidth * 0.8,
      behavior: "smooth",
    });
  const button =
    "grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-primary/60 hover:text-fg disabled:pointer-events-none disabled:opacity-30";

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="min-w-0">{title}</div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={edges.start}
            aria-label={t("Anterior")}
            className={button}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={edges.end}
            aria-label={t("Próximo")}
            className={button}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        ref={ref}
        className="scroll-slim -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-3 pt-2"
      >
        {children}
      </div>
    </div>
  );
}
