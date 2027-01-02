export const MAX_BODY = 500;
export const MAX_LINES = 10;
export const MIN_NICK = 2;
export const MAX_NICK = 20;
export const COOLDOWN_MS = 90_000;

const HIDDEN = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const TLD = "com|net|org|br|gg|io|xyz|ru|app|dev|link|shop|site|online|club|info|tv|tk|cc|jp|pt|cn|ly|be|uk|store|pw|ws|vip|biz|click|stream|download|games|page|edu|gov|html?";
const LINKS = [
  /h(?:tt|xx)ps?\s*:|\b[a-z][a-z\d+.-]+:\/\/|\bwww\s*\./iu,
  new RegExp(`[\\p{L}\\p{N}-]+\\.(?:${TLD})(?![\\p{L}\\p{N}])`, "iu"),
  /[\p{L}\p{N}-]+\.[a-z]{2,}\/\S/iu,
  /\bgg\/[a-z\d]{3,}/iu,
  /\b\d{1,3}(?:\.\d{1,3}){3}\b/,
  /\.\s*c\s+o\s+m\b/iu,
  /[a-z\d],com(?=\s*(?:$|\/|\.br))/imu,
  /\bponto\s+com(?=\s*(?:$|[/,.!?]|ponto\b|barra\b|br\b))/imu,
];
const OWN_LINK = /(?<![\p{L}\p{N}.@/:_-])(?:https?:\/\/)?(?:www\.)?digimondb\.com(?![\p{L}\p{N}@:_-]|\.[\p{L}\p{N}])(?:\/[\w/%-]*)?/giu;

// Desfaz os disfarces mais comuns ("site(dot)com", "site . com") antes de procurar links.
const undisguise = (s: string) =>
  s
    .replace(/\s*[([{<]\s*(?:\.|dot|ponto)\s*[)\]}>]\s*/giu, ".")
    .replace(new RegExp(`(?<=[a-z\\d])(?:\\s+dot\\s+|\\s+\\.\\s*|\\s*。\\s*)(?=(?:${TLD})(?![\\p{L}\\p{N}]))`, "giu"), ".");

export function hasLink(text: string) {
  const plainText = undisguise(text.replace(OWN_LINK, " "));
  return LINKS.some((rule) => rule.test(plainText));
}

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE = /\(?\b\d{2}\)?[\s.-]*9\d{4}[\s.-]?\d{4}\b/;

const WORDS = new Set([
  "viado", "viadinho", "traveco", "retardado", "retardada", "arrombado", "arrombada", "estupro", "estuprar", "estuprador", "pedofilo", "pedofilia",
  "caralho", "porra", "buceta", "boceta", "piroca", "punheta", "foder", "fodase", "foda-se", "puta", "putaria", "vadia", "porno", "pornografia", "nudes", "hentai",
  "boiola", "fdp", "vsf", "vtnc", "pqp", "pvta",
  "nigger", "niggers", "nigga", "faggot", "faggots", "fag", "retard", "rape", "rapist", "cunt", "kys", "porn", "whore", "slut", "fuck", "fucking", "fucker", "fucked", "motherfucker", "bitch", "bitches",
]);
const WORDS_JA = ["死ね", "ポルノ", "くそったれ", "くそやろう"];
// Estas também aparecem dentro de palavras comuns ("早くそれ", "スレイプモン"), então só valem no começo da palavra.
const ALONE_JA = /(?<!\p{Script=Hiragana})(?:ちんこ|まんこ)|(?<!\p{Script=Katakana})レイプ|(?<!\p{Script=Hiragana})くそ(?!\p{Script=Hiragana})|(?<!\p{Script=Katakana})クソ|糞/u;
const SPACED = /(?<![\p{L}\p{N}])[\p{L}\p{N}@$](?:[\s._*-]+[\p{L}\p{N}@$]){2,}(?![\p{L}\p{N}])/gu;
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const extraWords = () => (process.env.CHAT_BLOCKED_WORDS ?? "").split(",").map((w) => plain(w.trim())).filter(Boolean);

const unleet = (s: string) => s.replace(/[013457@$]/g, (c) => LEET[c]);

export function hasBlockedWord(text: string) {
  if (WORDS_JA.some((w) => text.includes(w)) || ALONE_JA.test(text)) return true;
  const extra = extraWords();
  const listed = (w: string) => WORDS.has(w) || extra.includes(w);
  const bad = (w: string) => listed(w) || (w.endsWith("s") && listed(w.slice(0, -1)));
  const base = plain(text);
  const spaced = (base.match(SPACED) ?? []).map((run) => unleet(run.replace(/[\s._*-]+/g, "")));
  if (spaced.some((run) => bad(run) || [...WORDS].some((w) => w.length >= 4 && run.includes(w)))) return true;
  return base
    .split(/[^\p{L}\p{N}@$-]+/u)
    .some((raw) => {
      const word = unleet(raw);
      return [raw, word, word.replace(/(.)\1{2,}/g, "$1"), word.replace(/(.)\1{2,}/g, "$1$1"), word.replace(/-/g, "")].some(bad);
    });
}

export function clean(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .normalize("NFC")
    .replace(HIDDEN, "")
    .replace(/(\p{M}{2})\p{M}+/gu, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type BodyError = "empty" | "long" | "link" | "personal" | "word";

export function checkBody(input: unknown): { body: string } | { error: BodyError } {
  if (typeof input !== "string") return { error: "empty" };
  const body = clean(input);
  if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(body)) return { error: "empty" };
  if ([...body].length > MAX_BODY || body.split("\n").length > MAX_LINES) return { error: "long" };
  const wide = body.normalize("NFKC");
  if (EMAIL.test(wide) || PHONE.test(wide)) return { error: "personal" };
  if (hasLink(wide)) return { error: "link" };
  if (hasBlockedWord(wide)) return { error: "word" };
  return { body };
}

export type NickError = "nick" | "nick-word" | "nick-reserved";

const NICK = /^[\p{Script=Latin}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー0-9][\p{Script=Latin}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー0-9 _.-]*$/u;
const RESERVED = /admin|digimondb|moderad|moderat|criador|suporte|support|oficial|official|管理人|運営/;

// Dois apelidos parecidos ("Tai", "t_a_i", "Táí") viram a mesma chave, para ninguém se passar por outro.
export const nickKey = (nick: string) => plain(nick.normalize("NFKC")).replace(/[ _.-]/g, "").replace(/[013457]/g, (c) => LEET[c]).replace(/l/g, "i");

export function checkNick(input: unknown): { nick: string; key: string } | { error: NickError } {
  if (typeof input !== "string") return { error: "nick" };
  const nick = clean(input).normalize("NFKC").replace(/\s+/g, " ");
  const size = [...nick].length;
  const key = nickKey(nick);
  if (size < MIN_NICK || size > MAX_NICK || !key || !NICK.test(nick) || hasLink(nick)) return { error: "nick" };
  if (hasBlockedWord(nick) || [...WORDS].some((w) => w.length >= 5 && key.includes(w.replace(/l/g, "i")))) return { error: "nick-word" };
  if (RESERVED.test(plain(nick).replace(/[ _.-]/g, "")) || /admin|digimondb|criador|oficiai|officiai/.test(key)) return { error: "nick-reserved" };
  return { nick, key };
}
