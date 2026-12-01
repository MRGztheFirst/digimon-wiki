import type { MetadataRoute } from "next";

const AI_BOTS = ["GPTBot", "CCBot", "Bytespider", "meta-externalagent", "Google-Extended", "anthropic-ai", "ClaudeBot", "Amazonbot", "Applebot-Extended"];
const SEO_BOTS = ["AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "DataForSeoBot", "BLEXBot", "PetalBot", "barkrowler", "serpstatbot", "Seekport"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: [...AI_BOTS, ...SEO_BOTS], disallow: "/" },
      { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/*?"] },
    ],
    sitemap: "https://www.digimondb.com/sitemap.xml",
  };
}
