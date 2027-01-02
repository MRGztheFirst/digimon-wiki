import type { CSSProperties, JSX } from "react";
import { cn } from "@/lib/utils";

type Props = {
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number | string;
  fill?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

export type PixelIcon = (props: Props) => JSX.Element;

const crisp = (size: number | string | undefined) => {
  const n = typeof size === "string" ? parseFloat(size) : (size ?? 16);
  return Math.max(16, Math.floor((Number.isFinite(n) ? n : 16) / 16) * 16);
};

function pixelIcon(name: string): PixelIcon {
  const mask = `url(/icons/ui/${name}.svg) center / 100% 100% no-repeat`;
  return function Icon({ size, className, style }) {
    const px = crisp(size);
    return <span aria-hidden="true" className={cn("inline-block shrink-0 bg-current", className)} style={{ mask, WebkitMask: mask, ...style, width: px, height: px }} />;
  };
}

const NAMES = [
  "all", "compare", "random", "universes", "trivia", "stages", "attributes", "types", "families", "groups",
  "years", "lines", "route", "team", "matchups", "games", "daily", "sources", "about", "support", "mail",
  "tv", "movie", "manga", "game", "egg", "card", "sparkles", "warning", "bookmark", "star",
  "crown", "trophy", "flame", "droplet", "leaf", "wind", "snowflake", "mountain", "zap", "cog",
  "circle", "circleSlash", "dna", "server", "network", "shapes", "target", "timer", "hourglass", "award",
  "flag", "code", "languages", "user", "report", "share", "help", "chat",
] as const;

export const PX = Object.fromEntries(NAMES.map((n) => [n, pixelIcon(n)])) as Record<(typeof NAMES)[number], PixelIcon>;
