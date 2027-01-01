import type { NextRequest } from "next/server";
import { fail, json, member, readWrite, toId } from "@/lib/chat/http";
import { report } from "@/lib/chat/store";

export async function POST(req: NextRequest) {
  const { data, error } = await readWrite(req);
  if (error) return error;
  const m = member(req);
  if (m.error) return m.error;
  if (m.user.banned) return fail("banned", 403);
  const id = toId(data.id);
  if (!id) return fail("invalid", 400);
  return report(id, m.user.userId) ? json({ ok: true }) : fail("not-found", 404);
}
