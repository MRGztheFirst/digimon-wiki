import type { NextRequest } from "next/server";
import { chatEnabled } from "@/lib/chat/config";
import { fail, json, member, readWrite, toId } from "@/lib/chat/http";
import { approve, ban, queue, reportCount, unban } from "@/lib/chat/store";

export const dynamic = "force-dynamic";

const ACTIONS: Record<string, (id: number) => boolean> = { approve, ban, unban };

export function GET(req: NextRequest) {
  if (!chatEnabled()) return fail("off", 503);
  const m = member(req);
  if (!m.user?.owner) return fail("not-found", 404);
  return json(req.nextUrl.searchParams.has("count") ? { count: reportCount() } : queue());
}

export async function POST(req: NextRequest) {
  const { data, error } = await readWrite(req);
  if (error) return error;
  const m = member(req);
  if (!m.user?.owner) return fail("not-found", 404);
  const id = toId(data.id);
  const action = typeof data.action === "string" && Object.hasOwn(ACTIONS, data.action) ? ACTIONS[data.action] : null;
  if (!id || !action) return fail("invalid", 400);
  return action(id) ? json({ ok: true }) : fail("not-found", 404);
}
