import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { DEFAULT_LOCALE, isLocale, localizePath } from "@/i18n/config";
import { chatEnabled, chatOrigin, google, subjectOf } from "@/lib/chat/config";
import { fail, redirectTo } from "@/lib/chat/http";
import { readCookie, setCookie, startSession } from "@/lib/chat/session";

export const dynamic = "force-dynamic";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

type Claims = { iss?: string; aud?: string; exp?: number; nonce?: string; sub?: string };

async function googleId(code: string, verifier: string, nonce: string) {
  const g = google();
  if (!g) return null;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ code, client_id: g.id, client_secret: g.secret, redirect_uri: g.redirectUri, grant_type: "authorization_code", code_verifier: verifier }),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const { id_token } = (await res.json()) as { id_token?: string };
  // O token vem direto do Google por HTTPS, então a assinatura não precisa ser conferida de novo.
  const c = JSON.parse(Buffer.from(id_token?.split(".")[1] ?? "", "base64url").toString("utf8")) as Claims;
  const valid = (c.iss === "https://accounts.google.com" || c.iss === "accounts.google.com") && c.aud === g.id && (c.exp ?? 0) * 1000 > Date.now() && c.nonce === nonce;
  return valid && typeof c.sub === "string" && c.sub ? c.sub : null;
}

export async function GET(req: NextRequest) {
  if (!chatEnabled()) return fail("off", 503);
  const [state = "", verifier = "", nonce = "", lang = ""] = (readCookie(req, "chat-login") ?? "").split(".");
  const page = `${chatOrigin()}${localizePath("/chat", isLocale(lang) ? lang : DEFAULT_LOCALE)}`;
  const q = req.nextUrl.searchParams;
  const code = q.get("code");

  let sub: string | null = null;
  if (code && state && same(state, q.get("state") ?? "")) {
    try {
      sub = await googleId(code, verifier, nonce);
    } catch (e) {
      console.error("chat: falha ao falar com o Google", e instanceof Error ? e.name : "");
    }
  }

  const res = redirectTo(sub ? `${page}#chat` : `${page}#${q.get("error") === "access_denied" ? "chat" : "login-falhou"}`);
  setCookie(res, "chat-login", "", 0);
  if (sub) startSession(req, res, subjectOf("google", sub));
  return res;
}
