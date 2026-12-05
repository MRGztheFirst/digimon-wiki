import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { LogoMark } from "@/components/logo";
import type { Locale } from "@/i18n/config";

export const OG_SIZE = { width: 1200, height: 630 };

const root = process.cwd();
const FONTS = [
  { name: "Chakra Petch", weight: 700, load: () => readFile(path.join(process.cwd(), "node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff")) },
  { name: "IBM Plex Sans", weight: 400, load: () => readFile(path.join(process.cwd(), "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff")) },
  { name: "IBM Plex Sans", weight: 600, load: () => readFile(path.join(process.cwd(), "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff")) },
] as const;
const JP_FONT = { name: "Noto Sans JP", weight: 700, load: () => readFile(path.join(process.cwd(), "node_modules/@fontsource/noto-sans-jp/files/noto-sans-jp-japanese-700-normal.woff")) } as const;

export type OgTheme = Record<"bg" | "surface" | "surface-2" | "line" | "fg" | "muted" | "primary" | "primary-fg" | "plate", string>;

let theme: Promise<OgTheme> | null = null;
export function ogTheme() {
  theme ??= readFile(path.join(root, "src/app/globals.css"), "utf8").then((css) => {
    const block = css.match(/\.dark\s*\{([^}]*)\}/)?.[1] ?? "";
    return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])) as OgTheme;
  });
  return theme;
}

async function fonts(locale: Locale) {
  const list = locale === "ja" ? [...FONTS, JP_FONT] : FONTS;
  return Promise.all(list.map(async (f) => ({ name: f.name, weight: f.weight, style: "normal" as const, data: await f.load() })));
}

const ART = /^\/art\/([\w-]+\.avif)$/;

async function artBytes(url: string) {
  const local = url.match(ART)?.[1];
  if (local) return readFile(path.join(root, "public/art/s", local));
  if (!url.startsWith("https://digi-api.com/images/")) return null;
  const res = await fetch(url);
  return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
}

export async function ogArt(url: string | null) {
  if (!url) return null;
  try {
    const bytes = await artBytes(url);
    if (!bytes) return null;
    const png = await sharp(bytes).resize(240, 240, { fit: "inside" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function ogImage(locale: Locale, render: (c: OgTheme) => React.ReactNode, caption: string) {
  const c = await ogTheme();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: c.bg, color: c.fg, fontFamily: "IBM Plex Sans, Noto Sans JP", padding: "48px 56px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <LogoMark size={40} shape={c.primary} glyph={c["primary-fg"]} />
          <div style={{ display: "flex", fontFamily: "Chakra Petch", fontWeight: 700, fontSize: 28 }}>
            Digimon<span style={{ opacity: 0.75, marginLeft: 8 }}>Database</span>
          </div>
          <div style={{ display: "flex", marginLeft: "auto", fontSize: 22, color: c.muted }}>{caption}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>{render(c)}</div>
        <div style={{ display: "flex", fontSize: 22, color: c.muted }}>digimondb.com</div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: await fonts(locale),
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" },
    },
  );
}

export function OgAvatar({ src, name, size, c, color }: { src: string | null; name: string; size: number; c: OgTheme; color?: string | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: size, height: size, borderRadius: 10, overflow: "hidden", background: c.plate, border: `2px solid ${c.line}` }}>
      <div style={{ display: "flex", height: 5, background: color ?? c.line }} />
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center" }}>
        {src ? <img src={src} alt={name} width={size - 20} height={size - 20} style={{ objectFit: "contain" }} /> : <span style={{ fontSize: size / 3, color: c.muted }}>?</span>}
      </div>
    </div>
  );
}
