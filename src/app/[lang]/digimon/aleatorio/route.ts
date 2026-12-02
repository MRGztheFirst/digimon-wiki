import { NextResponse } from "next/server";
import { randomDigimon } from "@/lib/random";
import { DEFAULT_LOCALE, isLocale, localizePath } from "@/i18n/config";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const [d] = await randomDigimon(1);
  const res = NextResponse.redirect(new URL(localizePath(d ? `/digimon/${d.slug}` : "/digimon", isLocale(lang) ? lang : DEFAULT_LOCALE), req.url));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
