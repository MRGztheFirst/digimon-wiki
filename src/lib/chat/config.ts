import "server-only";
import { createHmac } from "node:crypto";

const prod = process.env.NODE_ENV === "production";

const env = (name: string) => process.env[name]?.trim() || null;

export function chatOrigin() {
  return (env("CHAT_ORIGIN") ?? (prod ? "https://www.digimondb.com" : "http://localhost:3000")).replace(/\/+$/, "");
}

export const secureCookies = () => chatOrigin().startsWith("https://");

// Em produção o caminho é obrigatório: o pacote do site é trocado a cada deploy e levaria as mensagens junto.
export const chatFile = () => env("CHAT_DB") ?? (prod ? null : "data/chat.db");

function secret() {
  const s = env("CHAT_SECRET");
  return s && s.length >= 32 ? s : null;
}

export const chatEnabled = () => !process.env.VERCEL && !!chatFile() && !!secret();

export function google() {
  const id = env("GOOGLE_CLIENT_ID");
  const key = env("GOOGLE_CLIENT_SECRET");
  return id && key ? { id, secret: key, redirectUri: `${chatOrigin()}/api/chat/callback` } : null;
}

export const devLogin = () => !prod && env("CHAT_DEV_LOGIN") === "true";

// O ID do Google nunca é gravado, só este código derivado dele.
export function subjectOf(provider: string, id: string) {
  const s = secret();
  if (!s) throw new Error("CHAT_SECRET ausente.");
  return createHmac("sha256", s).update(`${provider}:${id}`).digest("hex");
}

export const isOwner = (subject: string) => (env("CHAT_OWNERS") ?? "").split(",").some((c) => c.trim() === subject);
