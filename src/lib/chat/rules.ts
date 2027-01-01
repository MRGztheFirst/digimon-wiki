export const MAX_BODY = 500;
export const MAX_LINES = 10;
export const MIN_NICK = 2;
export const MAX_NICK = 20;
export const COOLDOWN_MS = 90_000;

const HIDDEN = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const LINK = /https?:|www\.|\b(?:t\.me|bit\.ly|youtu\.be|wa\.me)\b|[\p{L}\p{N}-]+\.(?:com|net|org|br|gg|io|xyz|ru|app|dev|link|shop|site|online|club|info)(?![\p{L}\p{N}])/iu;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE = /\(?\b\d{2}\)?[\s.-]*9\d{4}[\s.-]?\d{4}\b/;

const WORDS = new Set([
  "viado", "viadinho", "traveco", "retardado", "retardada", "arrombado", "arrombada", "estupro", "estuprar", "estuprador", "pedofilo", "pedofilia",
  "caralho", "porra", "buceta", "boceta", "piroca", "punheta", "foder", "fodase", "foda-se", "puta", "putaria", "vadia", "porno", "pornografia", "nudes", "hentai",
  "nigger", "niggers", "nigga", "faggot", "faggots", "fag", "retard", "rape", "rapist", "cunt", "kys", "porn", "whore", "slut", "fuck", "fucking", "fucker", "fucked", "motherfucker",
]);
const WORDS_JA = ["死ね", "ちんこ", "まんこ", "レイプ", "ポルノ"];
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const extraWords = () => (process.env.CHAT_BLOCKED_WORDS ?? "").split(",").map((w) => plain(w.trim())).filter(Boolean);

export function hasBlockedWord(text: string) {
  if (WORDS_JA.some((w) => text.includes(w))) return true;
  const extra = extraWords();
  const bad = (w: string) => WORDS.has(w) || extra.includes(w);
  return plain(text)
    .split(/[^\p{L}\p{N}@$-]+/u)
    .some((raw) => {
      const word = raw.replace(/[013457@$]/g, (c) => LEET[c]);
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
  if (LINK.test(wide)) return { error: "link" };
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
  if (size < MIN_NICK || size > MAX_NICK || !key || !NICK.test(nick) || LINK.test(nick)) return { error: "nick" };
  if (hasBlockedWord(nick) || [...WORDS].some((w) => w.length >= 5 && key.includes(w.replace(/l/g, "i")))) return { error: "nick-word" };
  if (RESERVED.test(plain(nick).replace(/[ _.-]/g, "")) || /admin|digimondb|criador|oficiai|officiai/.test(key)) return { error: "nick-reserved" };
  return { nick, key };
}
