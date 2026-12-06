import React from "react";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { LOGO_STATIC, LogoMark } from "../src/components/logo";

const OUT = "public/brand";
const WHITE = { body: "#ffffff", top: "#cfe0ff", screen: "#0b1020", pixel: "#5ec8ff", detail: "#1f5ed8" };
type P = typeof LOGO_STATIC;

const inner = (p: P) => renderToStaticMarkup(React.createElement(LogoMark, { size: 40, ...p })).replace(/^<svg[^>]*>|<\/svg>$/g, "");
const svg = (p: P, bg?: string) =>
  bg
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 48 48"><rect x="-4" y="-4" width="48" height="48" rx="10" fill="${bg}"/>${inner(p)}</svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${inner(p)}</svg>`;
const png = (s: string, size: number, file: string) => sharp(Buffer.from(s), { density: 1200 }).resize(size, size).png().toFile(`${OUT}/${file}`);

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile("src/app/icon.svg", svg(LOGO_STATIC) + "\n");
  for (const s of [16, 32, 64, 128, 256, 512, 1024]) await png(svg(LOGO_STATIC), s, `digivice-${s}.png`);
  await png(svg(WHITE), 512, "digivice-branco-512.png");
  await png(svg(WHITE, "#12285c"), 512, "digivice-fundo-escuro-512.png");
  await png(svg(LOGO_STATIC, "#ffffff"), 512, "digivice-fundo-claro-512.png");
  await png(svg(LOGO_STATIC, "#0b1020"), 180, "apple-touch-icon.png");
  const font = await readFile("node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff");
  const lockups: [string, string, string, P][] = [
    ["digimon-database-fundo-escuro.png", "#0b1020", "#ffffff", LOGO_STATIC],
    ["digimon-database-barra.png", "#12285c", "#ffffff", WHITE],
    ["digimon-database-fundo-claro.png", "#ffffff", "#0b1020", LOGO_STATIC],
    ["digimon-database-transparente-claro.png", "transparent", "#0b1020", LOGO_STATIC],
    ["digimon-database-transparente-escuro.png", "transparent", "#ffffff", LOGO_STATIC],
  ];
  for (const [file, bg, fg, logo] of lockups) {
    const res = new ImageResponse(
      React.createElement(
        "div",
        { style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 28, background: bg, color: fg } },
        React.createElement(LogoMark, { size: 150, ...logo }),
        React.createElement(
          "div",
          { style: { display: "flex", fontFamily: "Chakra Petch", fontWeight: 700, fontSize: 96, letterSpacing: -1 } },
          "Digimon",
          React.createElement("span", { style: { opacity: 0.75, marginLeft: 24 } }, "Database"),
        ),
      ),
      { width: 1400, height: 300, fonts: [{ name: "Chakra Petch", weight: 700, style: "normal", data: font }] },
    );
    await writeFile(`${OUT}/${file}`, Buffer.from(await res.arrayBuffer()));
  }
  console.log(`Marca gerada em ${OUT} e src/app/icon.svg.`);
}

main();
