import type { NextRequest } from "next/server";
import { chatEnabled, devLogin, subjectOf } from "@/lib/chat/config";
import { fail, json, readWrite } from "@/lib/chat/http";
import { startSession } from "@/lib/chat/session";

// Entrada de teste, sem Google. Só existe rodando com "npm run dev" e CHAT_DEV_LOGIN="true".
export async function POST(req: NextRequest) {
  if (!chatEnabled() || !devLogin()) return fail("not-found", 404);
  const { data, error } = await readWrite(req);
  if (error) return error;
  const res = json({ ok: true });
  startSession(req, res, subjectOf("dev", typeof data.as === "string" ? data.as.slice(0, 40) : "teste"));
  return res;
}
