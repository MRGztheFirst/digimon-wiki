import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { isLocale } from "@/i18n/config";
import { chatFile } from "./chat/config";
import { db } from "./db";
import { pageExists } from "./page-exists";

const HOUR = 3_600_000;
const REPEAT = HOUR / 2;
const MAX_SEEN = 50_000;
const MAX_PER_VISITOR = 120;
// Antes disso a amostra é pequena demais e a lista mudaria a cada clique.
const MIN_TOTAL = 200;
const SECTIONS = new Set(["digimon", "linhas", "universos", "rota", "time"]);

type State = { store?: Database.Database; seen: Map<string, number>; visitors: Map<string, number>; salt: Buffer; slot: number; syncedAt: number };
const shared = globalThis as unknown as { views?: State };
const state: State = (shared.views ??= { seen: new Map(), visitors: new Map(), salt: randomBytes(16), slot: 0, syncedAt: 0 });

// Fica na pasta do chat, fora do site: o pacote é trocado a cada deploy e levaria a contagem junto.
function open() {
  if (state.store) return state.store;
  const file = chatFile();
  if (!file || process.env.VERCEL) return null;
  const full = path.join(path.dirname(path.resolve(/* turbopackIgnore: true */ file)), "views.db");
  mkdirSync(path.dirname(full), { recursive: true });
  const store = new Database(full);
  store.pragma("journal_mode = WAL");
  store.pragma("synchronous = NORMAL");
  store.pragma("busy_timeout = 2000");
  store.exec(`CREATE TABLE IF NOT EXISTS views (
    day TEXT NOT NULL, lang TEXT NOT NULL, section TEXT NOT NULL, slug TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (section, slug, day, lang)
  ) WITHOUT ROWID`);
  return (state.store = store);
}

// O endereço de quem visita vira um código que só existe na memória e muda quando o servidor reinicia.
function repeated(visitor: string, page: string) {
  const now = Date.now();
  const slot = Math.floor(now / REPEAT);
  if (slot !== state.slot) {
    state.slot = slot;
    state.visitors.clear();
    for (const [k, at] of state.seen) if (now - at > REPEAT) state.seen.delete(k);
  }
  const who = createHash("sha256").update(state.salt).update(visitor).digest("base64url").slice(0, 16);
  const key = `${who}|${page}`;
  const last = state.seen.get(key);
  if (last && now - last < REPEAT) return true;
  const count = (state.visitors.get(who) ?? 0) + 1;
  if (count > MAX_PER_VISITOR || state.seen.size >= MAX_SEEN) return true;
  state.visitors.set(who, count);
  state.seen.set(key, now);
  return false;
}

export async function countView(pathname: string, visitor: string) {
  const store = open();
  if (!store || pathname.length > 200) return false;
  let parts: string[];
  try {
    parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return false;
  }
  const lang = isLocale(parts[0]) ? parts.shift()! : "pt";
  const [section, ...rest] = parts;
  if (!SECTIONS.has(section) || !rest.length) return false;
  const slug = section === "rota" ? rest.join("/") : rest[0];
  if (repeated(visitor, `${section}/${slug}`) || !(await pageExists(section === "rota" ? parts : [section, slug], new URLSearchParams()))) return false;
  store
    .prepare("INSERT INTO views (day, lang, section, slug, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1")
    .run(new Date().toISOString().slice(0, 10), lang, section, slug);
  return true;
}

// Leva a contagem para o banco do site, de onde saem "Mais vistos" e a ordem por popularidade. Devolve se algo mudou.
export async function syncViews() {
  const store = open();
  if (!store || Date.now() - state.syncedAt < HOUR) return false;
  state.syncedAt = Date.now();
  const rows = store.prepare("SELECT slug, SUM(n) AS n FROM views WHERE section = 'digimon' GROUP BY slug").all() as { slug: string; n: number }[];
  if (rows.reduce((sum, r) => sum + r.n, 0) < MIN_TOTAL) return false;
  const totals = JSON.stringify(Object.fromEntries(rows.map((r) => [r.slug, r.n])));
  await db.$executeRaw`WITH v AS MATERIALIZED (SELECT key AS slug, value AS n FROM json_each(${totals}))
    UPDATE "Digimon" SET "viewCount" = COALESCE((SELECT n FROM v WHERE v.slug = "Digimon"."slug"), 0)`;
  return true;
}
