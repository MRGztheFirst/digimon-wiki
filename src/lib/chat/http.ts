import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { chatEnabled, chatOrigin, isOwner } from "./config";
import { currentSession } from "./session";
import { isBanned } from "./store";

const MAX_BYTES = 8192;
const NO_STORE = { "Cache-Control": "private, no-store" };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: NO_STORE });
export const fail = (error: string, status: number, extra?: object) => json({ error, ...extra }, status);

export function redirectTo(url: string) {
  return new NextResponse(null, { status: 303, headers: { Location: url, "Referrer-Policy": "no-referrer", ...NO_STORE } });
}

async function readJson(req: NextRequest): Promise<Record<string, unknown> | null> {
  if (!req.body) return {};
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  try {
    const data: unknown = JSON.parse(Buffer.concat(parts).toString("utf8") || "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// Toda escrita passa por aqui: só aceita pedidos feitos pela própria página do site.
export async function readWrite(req: NextRequest) {
  if (!chatEnabled()) return { error: fail("off", 503) };
  if (req.headers.get("origin") !== chatOrigin() || !req.headers.get("content-type")?.startsWith("application/json")) return { error: fail("origin", 403) };
  const data = await readJson(req);
  return data ? { data } : { error: fail("invalid", 400) };
}

export function member(req: NextRequest) {
  const s = currentSession(req);
  if (!s || s.userId === null) return { error: fail("login", 401) };
  return { user: { subject: s.subject, userId: s.userId, owner: isOwner(s.subject), banned: isBanned(s.subject) } };
}

export const toId = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);
