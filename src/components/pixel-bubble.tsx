import { cn } from "@/lib/utils";

const PAD = { left: "pl-[12px]", right: "pr-[12px]", top: "pt-[12px]" };
const TAIL = { left: "left-0 top-1/2 -translate-y-1/2", right: "right-0 top-1/2 -translate-y-1/2 -scale-x-100", top: "left-10 -top-[3px] rotate-90" };

// Balão de fala em pixel. A cor vem de --c, definida por quem usa.
export function Bubble({ children, side = "left", solid, className, inner, tail }: { children: React.ReactNode; side?: keyof typeof PAD; solid?: boolean; className?: string; inner?: string; tail?: string }) {
  return (
    <div className={cn("relative", PAD[side], className)}>
      <div className="px-cut px-edge">
        <div className={cn("px-cut px-4 py-3", solid ? "bg-(--c) text-white" : "px-fill", inner)}>{children}</div>
      </div>
      <svg viewBox="0 0 5 6" shapeRendering="crispEdges" aria-hidden="true" className={cn("px-tail", TAIL[side], tail)}>
        <path d="M0 2h1v2h-1zM1 1h1v4h-1zM2 0h3v6h-3z" fill="currentColor" />
        {!solid && <path d="M1 2h1v2h-1zM2 1h3v4h-3z" style={{ fill: "color-mix(in oklab, var(--c) 13%, var(--surface))" }} />}
      </svg>
    </div>
  );
}

export function Portrait({ slug, name = "", className, sizes = "56px", tint }: { slug: string; name?: string; className?: string; sizes?: string; tint?: boolean }) {
  return (
    <span className={cn("px-cut px-edge block shrink-0", className)}>
      <span className={cn("px-cut block h-full w-full", tint ? "px-tint" : "plate")}>
        <img src={`/art/s/${slug}.avif`} srcSet={`/art/s/${slug}.avif 240w, /art/${slug}.avif 800w`} sizes={sizes} alt={name} title={name || undefined} loading="lazy" decoding="async" className="h-full w-full object-contain p-[4%]" />
      </span>
    </span>
  );
}
