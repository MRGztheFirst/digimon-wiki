const CREATURE: [number, number, number, number][] = [
  [19, 8, 2, 1],
  [16, 9, 8, 2],
  [14, 11, 12, 2],
  [12, 13, 16, 7],
  [14, 20, 12, 2],
  [13, 22, 4, 2],
  [23, 22, 4, 2],
];
const EYES: [number, number, number, number][] = [
  [16, 14, 2, 3],
  [22, 14, 2, 3],
  [18, 18, 1, 1],
  [21, 18, 1, 1],
  [19, 19, 2, 1],
];

type Palette = { body: string; top: string; screen: string; pixel: string; detail: string };

const ON_BAR: Palette = { body: "#ffffff", top: "#cfe0ff", screen: "#0b1020", pixel: "#5ec8ff", detail: "var(--primary)" };
const ON_PAGE: Palette = { body: "var(--primary)", top: "color-mix(in srgb, var(--primary), #ffffff 25%)", screen: "#0b1020", pixel: "#5ec8ff", detail: "#0b1020" };
export const LOGO_STATIC: Palette = { body: "#1f5ed8", top: "#4d82ea", screen: "#0b1020", pixel: "#5ec8ff", detail: "#0b1020" };

export function Logo({ size = 28, onBar = false }: { size?: number; onBar?: boolean }) {
  return <LogoMark size={size} {...(onBar ? ON_BAR : ON_PAGE)} />;
}

export function LogoMark({ size, body, top, screen, pixel, detail }: { size: number } & Palette) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M11 2h18l6 6v18l-5 12H10L5 26V8Z" fill={body} />
      <path d="M11 2h18l6 6H5Z" fill={top} />
      <path d="M5 14H3v8h2ZM35 14h2v8h-2Z" fill={pixel} />
      <rect x="9" y="7" width="22" height="19" rx="2" fill={screen} />
      <g shapeRendering="crispEdges">
        {CREATURE.map(([x, y, w, h]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} fill={pixel} />
        ))}
        {EYES.map(([x, y, w, h]) => (
          <rect key={`e${x}-${y}`} x={x} y={y} width={w} height={h} fill={screen} />
        ))}
      </g>
      <path d="M14 30h12l-2 4h-8Z" fill={detail} />
    </svg>
  );
}

export function Wordmark({ className, short = false }: { className?: string; short?: boolean }) {
  return (
    <span className={`whitespace-nowrap font-brand text-[19px] font-bold leading-none tracking-[-0.01em] ${className ?? ""}`}>
      Digimon<span className={`font-medium opacity-75${short ? " max-[359px]:hidden" : ""}`}> Database</span>
    </span>
  );
}
