import type { NextRequest } from "next/server";
import { json, readWrite } from "@/lib/chat/http";
import { setCookie, stopSession } from "@/lib/chat/session";

export async function POST(req: NextRequest) {
  const { error } = await readWrite(req);
  if (error) return error;
  stopSession(req);
  const res = json({ ok: true });
  setCookie(res, "chat", "", 0);
  return res;
}
