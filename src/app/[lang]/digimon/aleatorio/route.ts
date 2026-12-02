import { NextResponse } from "next/server";
import { randomDigimon } from "@/lib/random";
import { DEFAULT_LOCALE, isLocale, localizePath } from "@/i18n/config";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const [d] = await randomDigimon(1);
  const location = localizePath(d ? `/digimon/${d.slug}` : "/digimon", isLocale(lang) ? lang : DEFAULT_LOCALE);
  return new NextResponse(null, { status: 307, headers: { Location: location, "Cache-Control": "private, no-store" } });
}
