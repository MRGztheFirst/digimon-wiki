import { readFile, writeFile } from "node:fs/promises";
import { createPrisma } from "./client";
import { MEDIA_DESCRIPTIONS } from "./seed-data/media-descriptions";

const KIND_FIXES: Record<string, string> = { "digimon-recollection": "manga" };

async function saveTranslations(locale: "en" | "ja") {
  const file = `src/i18n/content/${locale}.json`;
  const raw = await readFile(file, "utf8");
  const dict = JSON.parse(raw) as Record<string, string>;
  let added = 0;
  for (const text of Object.values(MEDIA_DESCRIPTIONS)) {
    if (dict[text.pt] === text[locale]) continue;
    dict[text.pt] = text[locale];
    added++;
  }
  if (!added) return 0;
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const body = Object.entries(dict).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(`,${nl}`);
  await writeFile(file, `{${nl}${body}${nl}}${raw.endsWith("\n") ? nl : ""}`);
  return added;
}

async function main() {
  const prisma = createPrisma();
  try {
    const empty = () => prisma.media.count({ where: { OR: [{ description: null }, { description: "" }] } });
    const before = await empty();
    let filled = 0;
    const missing: string[] = [];
    for (const [slug, text] of Object.entries(MEDIA_DESCRIPTIONS)) {
      const media = await prisma.media.findUnique({ where: { slug }, select: { id: true, description: true } });
      if (!media) {
        missing.push(slug);
        continue;
      }
      if (media.description) continue;
      await prisma.media.update({ where: { id: media.id }, data: { description: text.pt } });
      filled++;
    }
    for (const [slug, kind] of Object.entries(KIND_FIXES)) await prisma.media.updateMany({ where: { slug }, data: { kind } });
    const after = await empty();
    const [en, ja] = [await saveTranslations("en"), await saveTranslations("ja")];
    console.log(`Obras sem descrição: ${before} → ${after} (${filled} preenchidas). Traduções novas: ${en} em inglês, ${ja} em japonês.`);
    if (missing.length) console.log(`Não encontradas: ${missing.join(", ")}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
