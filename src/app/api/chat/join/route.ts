import type { NextRequest } from "next/server";
import { fail, json, readWrite } from "@/lib/chat/http";
import { isPartner } from "@/lib/chat/partners";
import { checkNick } from "@/lib/chat/rules";
import { currentSession, startSession } from "@/lib/chat/session";
import { isBanned, nickTaken, register } from "@/lib/chat/store";

export async function POST(req: NextRequest) {
  const { data, error } = await readWrite(req);
  if (error) return error;
  const s = currentSession(req);
  if (!s) return fail("login", 401);
  if (isBanned(s.subject)) return fail("banned", 403);
  if (data.agree !== true) return fail("agree", 400);
  if (!isPartner(data.partner)) return fail("partner", 400);
  const n = checkNick(data.nick);
  if ("error" in n) return fail(n.error, 400);
  if (nickTaken(n.key)) return fail("nick-taken", 409);
  if (register(s.subject, n.nick, n.key, data.partner) !== "ok") return fail("nick-taken", 409);
  const res = json({ ok: true });
  startSession(req, res, s.subject);
  return res;
}
