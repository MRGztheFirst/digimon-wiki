import { readFile } from "node:fs/promises";
import { createPrisma } from "./client";
import { PAGES_FILE, wikimonTitle, type PageCache } from "./fetch-wikimon";
import { clean, infobox } from "./import-wikimon-info";

const DRY = process.argv.includes("--dry");

const BASE: Record<string, string> = {
  ア: "a", イ: "i", ウ: "u", エ: "e", オ: "o", カ: "ka", キ: "ki", ク: "ku", ケ: "ke", コ: "ko", サ: "sa", シ: "shi", ス: "su", セ: "se", ソ: "so",
  タ: "ta", チ: "chi", ツ: "tsu", テ: "te", ト: "to", ナ: "na", ニ: "ni", ヌ: "nu", ネ: "ne", ノ: "no", ハ: "ha", ヒ: "hi", フ: "fu", ヘ: "he", ホ: "ho",
  マ: "ma", ミ: "mi", ム: "mu", メ: "me", モ: "mo", ヤ: "ya", ユ: "yu", ヨ: "yo", ラ: "ra", リ: "ri", ル: "ru", レ: "re", ロ: "ro", ワ: "wa", ヰ: "i", ヱ: "e", ヲ: "o", ン: "n",
  ガ: "ga", ギ: "gi", グ: "gu", ゲ: "ge", ゴ: "go", ザ: "za", ジ: "ji", ズ: "zu", ゼ: "ze", ゾ: "zo", ダ: "da", ヂ: "ji", ヅ: "zu", デ: "de", ド: "do",
  バ: "ba", ビ: "bi", ブ: "bu", ベ: "be", ボ: "bo", パ: "pa", ピ: "pi", プ: "pu", ペ: "pe", ポ: "po", ヴ: "vu",
  ァ: "a", ィ: "i", ゥ: "u", ェ: "e", ォ: "o", ャ: "ya", ュ: "yu", ョ: "yo", ヮ: "wa",
};
const DIGRAPH: Record<string, string> = {
  キャ: "kya", キュ: "kyu", キョ: "kyo", シャ: "sha", シュ: "shu", ショ: "sho", チャ: "cha", チュ: "chu", チョ: "cho", ニャ: "nya", ニュ: "nyu", ニョ: "nyo",
  ヒャ: "hya", ヒュ: "hyu", ヒョ: "hyo", ミャ: "mya", ミュ: "myu", ミョ: "myo", リャ: "rya", リュ: "ryu", リョ: "ryo", ギャ: "gya", ギュ: "gyu", ギョ: "gyo",
  ジャ: "ja", ジュ: "ju", ジョ: "jo", ビャ: "bya", ビュ: "byu", ビョ: "byo", ピャ: "pya", ピュ: "pyu", ピョ: "pyo", ヂャ: "ja", ヂュ: "ju", ヂョ: "jo",
  シェ: "she", ジェ: "je", チェ: "che", ティ: "ti", ディ: "di", トゥ: "tu", ドゥ: "du", テュ: "tyu", デュ: "dyu", ファ: "fa", フィ: "fi", フェ: "fe", フォ: "fo", フュ: "fyu",
  ウィ: "wi", ウェ: "we", ウォ: "wo", ヴァ: "va", ヴィ: "vi", ヴェ: "ve", ヴォ: "vo", ヴュ: "vyu", ツァ: "tsa", ツィ: "tsi", ツェ: "tse", ツォ: "tso", イェ: "ye",
  クァ: "kwa", クィ: "kwi", クェ: "kwe", クォ: "kwo", グァ: "gwa", スィ: "si", ズィ: "zi",
};
const MACRON: Record<string, string> = { a: "ā", i: "ī", u: "ū", e: "ē", o: "ō" };

export function romanize(jp: string) {
  const s = jp.normalize("NFKC").replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  if (/[一-鿿A-Za-z]/.test(s)) return null;
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const two = DIGRAPH[s.slice(i, i + 2)];
    const c = s[i];
    if (two) {
      out += two;
      i++;
    } else if (c === "ッ") {
      const next = DIGRAPH[s.slice(i + 1, i + 3)] ?? BASE[s[i + 1]];
      if (!next) return null;
      out += next.startsWith("ch") ? "t" : next[0];
    } else if (c === "ー") {
      const v = out.at(-1);
      if (!v || !MACRON[v]) return null;
      out = out.slice(0, -1) + MACRON[v];
    } else if (c === "ン") {
      const next = DIGRAPH[s.slice(i + 1, i + 3)] ?? BASE[s[i + 1]] ?? "";
      out += /^[aiueoy]/.test(next) ? "n'" : "n";
    } else if (BASE[c]) {
      const v = BASE[c];
      const prev = out.at(-1);
      if ((c === "ウ" && (prev === "o" || prev === "u")) && i > 0 && s[i - 1] !== "ッ") out = out.slice(0, -1) + MACRON[prev];
      else out += v;
    } else if (/[A-Za-z0-9 ()+:.&!?'-]/.test(c)) {
      out += c;
    } else {
      return null;
    }
  }
  return out.replace(/(^|[\s(+:-])([a-zāīūēō])/g, (_, p: string, l: string) => p + l.toUpperCase()).replace(/\s+/g, " ").trim();
}

const plain = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/cch/g, "tch").replace(/hu/g, "fu").replace(/jy/g, "j").replace(/ou/g, "o").replace(/aa+|ii+|uu+|ee+|oo+/g, (m) => m[0]);

async function main() {
  const prisma = createPrisma();
  try {
    const pages = JSON.parse(await readFile(PAGES_FILE, "utf8")) as PageCache;
    const all = await prisma.digimon.findMany({ select: { id: true, name: true, nameJp: true, romaji: true, pronunciation: true, firstYear: true, drbYear: true } });
    const counts = { romaji: 0, agreed: 0, own: 0, years: 0 };
    const differ: string[] = [];
    for (const d of all) {
      const title = wikimonTitle(pages, d.name);
      const fields = (title && infobox(pages.pages[title] ?? "")) || {};
      const data: { romaji?: string; pronunciation?: string; firstYear?: number } = {};
      if (!d.romaji && d.nameJp) {
        const ours = romanize(d.nameJp);
        const theirs = clean(fields.rom);
        if (ours) {
          if (theirs && plain(theirs) !== plain(ours)) differ.push(`${d.name}: ${ours} | Wikimon ${theirs}`);
          else {
            data.romaji = ours;
            if (!d.pronunciation) data.pronunciation = ours;
            counts.romaji++;
            if (theirs) counts.agreed++;
            else counts.own++;
          }
        }
      }
      if (!d.firstYear) {
        const year = Number(clean(fields.yd)?.match(/^\d{4}/)?.[0]);
        if (year >= 1997 && (!d.drbYear || year <= d.drbYear)) {
          data.firstYear = year;
          counts.years++;
        }
      }
      if (!DRY && Object.keys(data).length) await prisma.digimon.update({ where: { id: d.id }, data });
    }
    console.log(`${DRY ? "[simulação] " : ""}Romanização: ${counts.romaji} (${counts.agreed} batem com o Wikimon, ${counts.own} só pelo nome oficial). Divergentes deixados vazios: ${differ.length}.`);
    if (differ.length) console.log(differ.slice(0, 60).join("\n"));
    console.log(`Ano de estreia: ${counts.years}.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
