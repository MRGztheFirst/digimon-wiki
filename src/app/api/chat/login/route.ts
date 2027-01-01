import { createHash, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { isLocale } from "@/i18n/config";
import { chatEnabled, google } from "@/lib/chat/config";
import { fail, redirectTo } from "@/lib/chat/http";
import { setCookie } from "@/lib/chat/session";

export const dynamic = "force-dynamic";

const random = () => randomBytes(32).toString("base64url");

export function GET(req: NextRequest) {
  const g = google();
  if (!chatEnabled() || !g) return fail("off", 503);
  const lang = req.nextUrl.searchParams.get("lang");
  const state = random();
  const verifier = random();
  const nonce = random();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: g.id,
    redirect_uri: g.redirectUri,
    response_type: "code",
    scope: "openid",
    state,
    nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  const res = redirectTo(url.toString());
  setCookie(res, "chat-login", [state, verifier, nonce, isLocale(lang) ? lang : "pt"].join("."), 10 * 60_000);
  return res;
}
