import { cn } from "@/lib/utils";

// Coroa em pixel que marca quem criou o site.
export function Crown({ label, className }: { label: string; className?: string }) {
  return (
    <svg viewBox="0 0 13 9" shapeRendering="crispEdges" role="img" aria-label={label} className={cn("h-[18px] w-[26px] shrink-0", className)}>
      <title>{label}</title>
      <path fill="#78350f" d="M5 0h3v1h-3zM0 1h3v1h-3zM5 1h1v1h-1zM7 1h1v1h-1zM10 1h3v1h-3zM0 2h1v1h-1zM2 2h1v1h-1zM4 2h1v1h-1zM8 2h1v1h-1zM10 2h1v1h-1zM12 2h1v1h-1zM0 3h1v1h-1zM3 3h2v1h-2zM8 3h2v1h-2zM12 3h1v1h-1zM0 4h1v1h-1zM12 4h1v1h-1zM0 5h1v1h-1zM12 5h1v1h-1zM0 6h1v1h-1zM12 6h1v1h-1zM0 7h1v1h-1zM12 7h1v1h-1zM0 8h13v1h-13z" />
      <path fill="#fbbf24" d="M5 2h3v1h-3zM1 3h2v1h-2zM5 3h3v1h-3zM10 3h2v1h-2zM1 4h11v1h-11zM1 5h2v1h-2zM4 5h2v1h-2zM7 5h2v1h-2zM10 5h2v1h-2zM1 6h11v1h-11z" />
      <path fill="#fef3c7" d="M6 1h1v1h-1zM1 2h1v1h-1zM11 2h1v1h-1z" />
      <path fill="#ef4444" d="M3 5h1v1h-1zM6 5h1v1h-1zM9 5h1v1h-1z" />
      <path fill="#d97706" d="M1 7h11v1h-11z" />
    </svg>
  );
}
