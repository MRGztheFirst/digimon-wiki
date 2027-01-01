import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { secureCookies } from "./config";
import { createSession, endSession, findSession } from "./store";

const DAYS_30 = 30 * 86_400_000;
const MIN_15 = 15 * 60_000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export const cookieName = (name: string) => (secureCookies() ? `__Host-${name}` : name);

const base = () => ({ httpOnly: true, secure: secureCookies(), sameSite: "lax" as const, path: "/" });

export function setCookie(res: NextResponse, name: string, value: string, ms: number) {
  res.cookies.set(cookieName(name), value, { ...base(), maxAge: Math.floor(ms / 1000) });
}

export const readCookie = (req: NextRequest, name: string) => req.cookies.get(cookieName(name))?.value ?? null;

export function startSession(req: NextRequest, res: NextResponse, subject: string) {
  stopSession(req);
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const { known } = createSession(hash(token), subject, now + DAYS_30, now + MIN_15);
  setCookie(res, "chat", token, known ? DAYS_30 : MIN_15);
}

export function currentSession(req: NextRequest) {
  const token = readCookie(req, "chat");
  return token ? findSession(hash(token)) : null;
}

export function stopSession(req: NextRequest) {
  const token = readCookie(req, "chat");
  if (token) endSession(hash(token));
}
