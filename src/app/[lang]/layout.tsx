import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { notFound } from "next/navigation";
import "@fontsource/chakra-petch/500.css";
import "@fontsource/chakra-petch/600.css";
import "@fontsource/chakra-petch/700.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/400-italic.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/noto-sans-jp/400.css";
import "@fontsource/noto-sans-jp/500.css";
import "../globals.css";
import { SiteHeader } from "@/components/site-header";
import { DigitalRain } from "@/components/digital-rain";
import { SiteFooter } from "@/components/site-footer";
import { ReportButton } from "@/components/report-button";
import { ViewCounter } from "@/components/view-counter";
import { I18nProvider } from "@/i18n/client";
import { DEFAULT_LOCALE, LOCALES, LOCALE_COOKIE, LOCALE_INFO, isLocale } from "@/i18n/config";
import { uiMessages } from "@/i18n/messages";
import { getI18n, localeFromParams } from "@/i18n/server";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  await localeFromParams(params);
  const { t, locale } = await getI18n();
  return {
    metadataBase: new URL("https://www.digimondb.com"),
    title: { default: t("Digimon Database — Enciclopédia de Digimon"), template: "%s · Digimon Database" },
    description: t("Enciclopédia de Digimon com linhas evolutivas interativas, diferenças entre jogos e mídias, pesquisa avançada e comparador."),
    openGraph: {
      type: "website",
      siteName: "Digimon Database",
      locale: LOCALE_INFO[locale].ogLocale,
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => LOCALE_INFO[l].ogLocale),
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#121110" },
    { media: "(prefers-color-scheme: light)", color: "#f2eee5" },
  ],
};

const OTHER_LOCALES = LOCALES.filter((l) => l !== DEFAULT_LOCALE);

const preferenceScript = `try{var k=${JSON.stringify(LOCALE_COOKIE)},all=${JSON.stringify(LOCALES)},other=${JSON.stringify(OTHER_LOCALES)};var m=document.cookie.match(new RegExp("(?:^|; )"+k+"=([a-z]+)"));var l=m&&all.indexOf(m[1])>=0?m[1]:null;if(!l&&!/bot|crawl|spider|slurp|preview|embed|facebookexternalhit|headless|lighthouse/i.test(navigator.userAgent)){var ls=navigator.languages||[navigator.language];for(var i=0;i<ls.length&&!l;i++){var b=String(ls[i]||"").toLowerCase().split("-")[0];if(all.indexOf(b)>=0)l=b}if(l)document.cookie=k+"="+l+"; path=/; max-age=31536000; samesite=lax"}var p=location.pathname;if(l&&other.indexOf(l)>=0&&p.indexOf("/admin")!==0)location.replace("/"+l+(p==="/"?"":p)+location.search+location.hash)}catch(e){}`;

const themeScript = `try{if(localStorage.getItem('theme')==='light'){document.documentElement.classList.remove('dark')}}catch(e){}`;

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  if (!isLocale(await localeFromParams(params))) notFound();
  const { locale } = await getI18n();
  return (
    <html lang={LOCALE_INFO[locale].htmlLang} className="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {locale === DEFAULT_LOCALE && <script dangerouslySetInnerHTML={{ __html: preferenceScript }} />}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-screen flex-col font-sans">
        <DigitalRain className="fixed inset-0 -z-10 opacity-[0.3] dark:opacity-[0.16]" />
        <I18nProvider locale={locale} messages={uiMessages[locale]}>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
          <ReportButton />
          <ViewCounter />
        </I18nProvider>
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
