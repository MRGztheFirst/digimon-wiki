const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const BASE = ALPHABET.length;

export const encodeTeam = (numbers: number[]) => numbers.map((n) => ALPHABET[Math.floor(n / BASE)] + ALPHABET[n % BASE]).join("");

export function decodeTeam(code: string | undefined, max = 6) {
  if (!code || !/^[0-9a-zA-Z]+$/.test(code) || code.length % 2) return [];
  const numbers = (code.match(/../g) ?? []).map(([a, b]) => ALPHABET.indexOf(a) * BASE + ALPHABET.indexOf(b));
  return [...new Set(numbers.filter((n) => n > 0))].slice(0, max);
}
