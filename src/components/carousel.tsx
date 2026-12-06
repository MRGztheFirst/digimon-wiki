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
  const thumb = useRef<HTMLSpanElement>(null);
  const drag = useRef({ x: 0, left: 0, active: false, moved: false });
  const [edges, setEdges] = useState({ start: true, end: false });
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = el.scrollWidth - el.clientWidth;
      const start = el.scrollLeft <= 4;
      const end = el.scrollLeft >= max - 4;
      setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
      setOverflow(max > 4);
      const width = Math.min(100, (el.clientWidth / el.scrollWidth) * 100);
      const left = max > 0 ? (el.scrollLeft / max) * (100 - width) : 0;
      if (thumb.current) {
        thumb.current.style.width = `${width}%`;
        thumb.current.style.transform = `translateX(${(left / width) * 100}%)`;
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const go = (dir: 1 | -1) =>
    ref.current?.scrollBy({
      left: dir * ref.current.clientWidth * 0.8,
      behavior: "smooth",
    });

  const release = () => {
    const el = ref.current;
    if (el) el.style.scrollSnapType = "";
    drag.current.active = false;
    if (el) el.style.cursor = "";
  };

  const onTrackDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse" || e.button !== 0) return;
    drag.current = { x: e.clientX, left: el.scrollLeft, active: true, moved: false };
  };

  const onTrackMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || !drag.current.active) return;
    const dx = e.clientX - drag.current.x;
    if (!drag.current.moved) {
      if (Math.abs(dx) < 5) return;
      drag.current.moved = true;
      el.style.scrollSnapType = "none";
      el.style.cursor = "grabbing";
      el.setPointerCapture(e.pointerId);
    }
    el.scrollLeft = drag.current.left - dx;
  };

  const onTrackClick = (e: React.MouseEvent) => {
    if (!drag.current.moved) return;
    e.preventDefault();
    e.stopPropagation();
    drag.current.moved = false;
  };

  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    el.scrollLeft = ratio * el.scrollWidth - el.clientWidth / 2;
  };

  const onBarDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.button !== 0) return;
    el.style.scrollSnapType = "none";
    e.currentTarget.setPointerCapture(e.pointerId);
    seek(e);
  };

  return (
    <div className="holo">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="holo-led shrink-0" aria-hidden="true" />
          {title}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={edges.start}
            aria-label={t("Anterior")}
            className="holo-btn"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={edges.end}
            aria-label={t("Próximo")}
            className="holo-btn"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="relative">
        <span className="holo-fade holo-fade-l" style={{ opacity: edges.start ? 0 : 1 }} aria-hidden="true" />
        <span className="holo-fade holo-fade-r" style={{ opacity: edges.end ? 0 : 1 }} aria-hidden="true" />
        <div
          ref={ref}
          onPointerDown={onTrackDown}
          onPointerMove={onTrackMove}
          onPointerUp={release}
          onPointerCancel={release}
          onClickCapture={onTrackClick}
          onDragStart={(e) => e.preventDefault()}
          className="holo-track -mx-1 flex cursor-grab snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-4 pt-2"
        >
          {children}
        </div>
      </div>
      <div
        className="group/bar -my-2 cursor-pointer touch-none py-2"
        style={{ visibility: overflow ? "visible" : "hidden" }}
        aria-hidden="true"
        onPointerDown={onBarDown}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seek(e)}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div className="holo-bar mt-1 transition-[height] group-hover/bar:h-[5px]">
          <span ref={thumb} />
        </div>
      </div>
    </div>
  );
}
