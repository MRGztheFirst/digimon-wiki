import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { Locale } from "@/i18n/config";
import { chatFile, isOwner } from "./config";
import { COOLDOWN_MS } from "./rules";

const PAGE = 50;
const HIDE_AT = 3;
const DAY = 86_400_000;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT NOT NULL UNIQUE,
    nick TEXT NOT NULL,
    nick_key TEXT NOT NULL UNIQUE,
    partner TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    subject TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    lang TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    reviewed INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS messages_lang ON messages(lang, id);
  CREATE INDEX IF NOT EXISTS messages_user ON messages(user_id);
  CREATE TABLE IF NOT EXISTS reports (
    message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (message_id, user_id)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS reports_user ON reports(user_id);
  CREATE TABLE IF NOT EXISTS throttle (subject TEXT PRIMARY KEY, last_post_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS bans (subject TEXT PRIMARY KEY, nick TEXT NOT NULL, created_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
  INSERT OR IGNORE INTO meta VALUES ('rev', 1);
`;

const shared = globalThis as unknown as { chatDb?: Database.Database };

function open() {
  if (shared.chatDb) return shared.chatDb;
  const file = chatFile();
  if (!file) throw new Error("CHAT_DB ausente.");
  const full = path.resolve(/* turbopackIgnore: true */ file);
  mkdirSync(path.dirname(full), { recursive: true });
  const db = new Database(full);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 3000");
  db.pragma("secure_delete = ON");
  db.exec(SCHEMA);
  return (shared.chatDb = db);
}

const get = <T>(sql: string, ...args: unknown[]) => open().prepare(sql).get(...args) as T | undefined;
const all = <T>(sql: string, ...args: unknown[]) => open().prepare(sql).all(...args) as T[];
const run = (sql: string, ...args: unknown[]) => open().prepare(sql).run(...args);
const atomic = <T>(fn: () => T) => open().transaction(fn).immediate();
const bump = () => run("UPDATE meta SET value = value + 1 WHERE key = 'rev'");

export type ChatMessage = { id: number; nick: string; partner: string; body: string; lang: string; at: number; owner: boolean };
export type Session = { subject: string; userId: number | null; nick: string | null; partner: string | null };

type Row = { id: number; nick: string; partner: string; body: string; lang: string; at: number; subject: string };
const toMessage = ({ subject, ...m }: Row): ChatMessage => ({ ...m, owner: isOwner(subject) });

export const revision = () => get<{ value: number }>("SELECT value FROM meta WHERE key = 'rev'")!.value;

export function listMessages(lang: Locale | null, before?: number) {
  const rows = all<Row>(
    `SELECT m.id, u.nick, u.partner, m.body, m.lang, m.created_at AS at, u.subject FROM messages m JOIN users u ON u.id = m.user_id
     WHERE m.hidden = 0 AND m.id < ?${lang ? " AND m.lang = ?" : ""} ORDER BY m.id DESC LIMIT ?`,
    before ?? Number.MAX_SAFE_INTEGER,
    ...(lang ? [lang] : []),
    PAGE + 1,
  );
  return { messages: rows.slice(0, PAGE).reverse().map(toMessage), more: rows.length > PAGE };
}

export function createSession(tokenHash: string, subject: string, expiresAt: number, pendingUntil: number) {
  return atomic(() => {
    const now = Date.now();
    run("DELETE FROM sessions WHERE expires_at < ?", now);
    run("DELETE FROM throttle WHERE last_post_at < ?", now - DAY);
    const user = get<{ id: number }>("SELECT id FROM users WHERE subject = ?", subject);
    run("INSERT INTO sessions VALUES (?, ?, ?, ?)", tokenHash, subject, user?.id ?? null, user ? expiresAt : pendingUntil);
    return { known: !!user };
  });
}

export const findSession = (tokenHash: string) =>
  get<Session>(
    `SELECT s.subject, s.user_id AS userId, u.nick, u.partner FROM sessions s LEFT JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
    tokenHash,
    Date.now(),
  ) ?? null;

export const endSession = (tokenHash: string) => void run("DELETE FROM sessions WHERE token_hash = ?", tokenHash);

export const isBanned = (subject: string) => !!get("SELECT 1 FROM bans WHERE subject = ?", subject);

export const nickTaken = (key: string) => !!get("SELECT 1 FROM users WHERE nick_key = ?", key);

export function register(subject: string, nick: string, key: string, partner: string): "ok" | "nick-taken" {
  return atomic(() => {
    if (get("SELECT 1 FROM users WHERE subject = ?", subject)) return "ok";
    if (nickTaken(key)) return "nick-taken";
    run("INSERT INTO users (subject, nick, nick_key, partner, created_at) VALUES (?, ?, ?, ?, ?)", subject, nick, key, partner, Date.now());
    return "ok";
  });
}

export const setPartner = (userId: number, partner: string) =>
  atomic(() => void (run("UPDATE users SET partner = ? WHERE id = ? AND partner <> ?", partner, userId, partner).changes && bump()));

// O dono do site escreve sem esperar.
export function waitFor(subject: string) {
  if (isOwner(subject)) return 0;
  const row = get<{ at: number }>("SELECT last_post_at AS at FROM throttle WHERE subject = ?", subject);
  return row ? Math.max(0, row.at + COOLDOWN_MS - Date.now()) : 0;
}

export function post(session: { subject: string; userId: number }, body: string, lang: Locale): { id: number } | { error: "banned" | "wait" | "repeat"; wait?: number } {
  return atomic(() => {
    if (isBanned(session.subject)) return { error: "banned" as const };
    const wait = waitFor(session.subject);
    if (wait > 0) return { error: "wait" as const, wait };
    const last = get<{ body: string }>("SELECT body FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT 1", session.userId);
    if (last?.body === body) return { error: "repeat" as const };
    const now = Date.now();
    const { lastInsertRowid } = run("INSERT INTO messages (user_id, body, lang, created_at) VALUES (?, ?, ?, ?)", session.userId, body, lang, now);
    run("INSERT INTO throttle VALUES (?, ?) ON CONFLICT(subject) DO UPDATE SET last_post_at = excluded.last_post_at", session.subject, now);
    bump();
    return { id: Number(lastInsertRowid) };
  });
}

export function removeMessage(id: number, byUser: number | null) {
  return atomic(() => {
    const { changes } = byUser === null ? run("DELETE FROM messages WHERE id = ?", id) : run("DELETE FROM messages WHERE id = ? AND user_id = ?", id, byUser);
    if (changes) bump();
    return changes > 0;
  });
}

export function report(id: number, userId: number) {
  return atomic(() => {
    const m = get<{ user_id: number; reviewed: number; subject: string }>(
      "SELECT m.user_id, m.reviewed, u.subject FROM messages m JOIN users u ON u.id = m.user_id WHERE m.id = ? AND m.hidden = 0",
      id,
    );
    if (!m || m.user_id === userId) return false;
    run("INSERT OR IGNORE INTO reports VALUES (?, ?)", id, userId);
    const { n } = get<{ n: number }>("SELECT COUNT(*) AS n FROM reports WHERE message_id = ?", id)!;
    if (n >= HIDE_AT && !m.reviewed && !isOwner(m.subject)) {
      run("UPDATE messages SET hidden = 1 WHERE id = ?", id);
      bump();
    }
    return true;
  });
}

export function deleteAccount(userId: number) {
  atomic(() => {
    run("DELETE FROM users WHERE id = ?", userId);
    bump();
  });
}

export const reportCount = () =>
  get<{ n: number }>("SELECT COUNT(DISTINCT r.message_id) AS n FROM reports r JOIN messages m ON m.id = r.message_id WHERE m.reviewed = 0")!.n;

export function queue() {
  const reported = all<Row & { hidden: number; reports: number }>(
    `SELECT m.id, u.nick, u.partner, m.body, m.lang, m.created_at AS at, u.subject, m.hidden, COUNT(*) AS reports
     FROM reports r JOIN messages m ON m.id = r.message_id JOIN users u ON u.id = m.user_id
     WHERE m.reviewed = 0 GROUP BY m.id ORDER BY m.hidden DESC, reports DESC, m.id DESC LIMIT 100`,
  ).map(({ subject: _, ...m }) => ({ ...m, hidden: !!m.hidden }));
  const banned = all<{ id: number; nick: string; at: number }>("SELECT rowid AS id, nick, created_at AS at FROM bans ORDER BY created_at DESC LIMIT 200");
  return { reported, banned };
}

export const approve = (id: number) =>
  atomic(() => {
    const { changes } = run("UPDATE messages SET hidden = 0, reviewed = 1 WHERE id = ?", id);
    if (changes) bump();
    return changes > 0;
  });

// Bloqueia quem escreveu a mensagem e apaga tudo o que a pessoa mandou.
export const ban = (messageId: number) =>
  atomic(() => {
    const u = get<{ id: number; subject: string; nick: string }>("SELECT u.id, u.subject, u.nick FROM messages m JOIN users u ON u.id = m.user_id WHERE m.id = ?", messageId);
    if (!u || isOwner(u.subject)) return false;
    run("INSERT OR IGNORE INTO bans VALUES (?, ?, ?)", u.subject, u.nick, Date.now());
    run("DELETE FROM messages WHERE user_id = ?", u.id);
    run("DELETE FROM reports WHERE user_id = ?", u.id);
    bump();
    return true;
  });

export const unban = (id: number) => run("DELETE FROM bans WHERE rowid = ?", id).changes > 0;
