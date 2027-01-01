import type { NextRequest } from "next/server";
import { chatEnabled, devLogin, google, isOwner } from "@/lib/chat/config";
import { fail, json, member, readWrite } from "@/lib/chat/http";
import { isPartner } from "@/lib/chat/partners";
import { currentSession, setCookie } from "@/lib/chat/session";
import { deleteAccount, isBanned, setPartner, waitFor } from "@/lib/chat/store";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  if (!chatEnabled()) return json({ enabled: false });
  const base = { enabled: true, google: !!google(), dev: devLogin() };
  const s = currentSession(req);
  if (!s) return json({ ...base, state: "anon" });
  const banned = isBanned(s.subject);
  if (s.userId === null) return json({ ...base, state: "pending", banned });
  return json({ ...base, state: "user", banned, nick: s.nick, partner: s.partner, owner: isOwner(s.subject), code: s.subject, wait: waitFor(s.subject) });
}

export async function PATCH(req: NextRequest) {
  const { data, error } = await readWrite(req);
  if (error) return error;
  const m = member(req);
  if (m.error) return m.error;
  if (m.user.banned) return fail("banned", 403);
  if (!isPartner(data.partner)) return fail("partner", 400);
  setPartner(m.user.userId, data.partner);
  return json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { error } = await readWrite(req);
  if (error) return error;
  const m = member(req);
  if (m.error) return m.error;
  deleteAccount(m.user.userId);
  const res = json({ ok: true });
  setCookie(res, "chat", "", 0);
  return res;
}
