import type { NextRequest } from "next/server";
import { isLocale } from "@/i18n/config";
import { chatEnabled } from "@/lib/chat/config";
import { fail, json, member, readWrite, toId } from "@/lib/chat/http";
import { checkBody } from "@/lib/chat/rules";
import { listMessages, post, removeMessage, revision, waitFor } from "@/lib/chat/store";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  if (!chatEnabled()) return fail("off", 503);
  const q = req.nextUrl.searchParams;
  const lang = q.get("lang");
  const only = isLocale(lang) ? lang : null;
  const before = toId(Number(q.get("before")));
  if (before) return json(listMessages(only, before));
  const rev = revision();
  return q.get("rev") === String(rev) ? json({ rev }) : json({ rev, ...listMessages(only) });
}

export async function POST(req: NextRequest) {
  const { data, error } = await readWrite(req);
  if (error) return error;
  const m = member(req);
  if (m.error) return m.error;
  const checked = checkBody(data.body);
  if ("error" in checked) return fail(checked.error, 400);
  if (!isLocale(data.lang)) return fail("invalid", 400);
  const r = post(m.user, checked.body, data.lang);
  if ("error" in r) return fail(r.error, r.error === "banned" ? 403 : r.error === "wait" ? 429 : 409, { wait: r.wait });
  return json({ id: r.id, wait: waitFor(m.user.subject) }, 201);
}

export async function DELETE(req: NextRequest) {
  const { data, error } = await readWrite(req);
  if (error) return error;
  const m = member(req);
  if (m.error) return m.error;
  const id = toId(data.id);
  if (!id) return fail("invalid", 400);
  return removeMessage(id, m.user.owner ? null : m.user.userId) ? json({ ok: true }) : fail("not-found", 404);
}
