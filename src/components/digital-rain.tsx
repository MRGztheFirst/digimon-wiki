"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const GLYPHS = "0123456789ABCDEF";
const SIZE = 14;
const FPS = 12;

export function DigitalRain({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let drops: number[] = [];
    let frame = 0;
    let last = 0;
    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const columns = Math.ceil(canvas.clientWidth / SIZE);
      if (drops.length !== columns) drops = Array.from({ length: columns }, () => Math.random() * (canvas.clientHeight / SIZE));
    };
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (document.hidden || now - last < 1000 / FPS) return;
      last = now;
      const color = getComputedStyle(canvas).color;
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      ctx.font = `${SIZE - 2}px ui-monospace, monospace`;
      drops.forEach((y, i) => {
        for (let k = 0; k < 6; k++) {
          ctx.globalAlpha = (1 - k / 6) * 0.9;
          ctx.fillStyle = color;
          ctx.fillText(GLYPHS[Math.floor(Math.random() * GLYPHS.length)], i * SIZE, (y - k) * SIZE);
        }
        drops[i] = y * SIZE > canvas.clientHeight + 6 * SIZE && Math.random() > 0.97 ? Math.random() * -20 : y + 1;
      });
      ctx.globalAlpha = 1;
    };
    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none h-full w-full text-primary", className)} />;
}
