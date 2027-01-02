import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { countView, syncViews } from "@/lib/views";

export const dynamic = "force-dynamic";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit/i;
const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: NextRequest) {
  const h = req.headers;
  const size = Number(h.get("content-length"));
  if (h.get("sec-fetch-site") !== "same-origin" || BOT.test(h.get("user-agent") ?? "bot") || !(size > 0 && size <= 400)) return done();
  try {
    const visitor = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    await countView(await req.text(), visitor);
    if (await syncViews()) revalidatePath("/[lang]", "page");
  } catch (e) {
    console.error("visita:", e instanceof Error ? e.message : e);
  }
  return done();
}
