import type { NextConfig } from "next";

const isProdCommand = process.env.NODE_ENV === "production" && !process.env.VERCEL;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  allowedDevOrigins: ["172.16.20.223"],
  distDir: isProdCommand ? ".next-prod" : ".next",
  output: isProdCommand ? "standalone" : undefined,
  outputFileTracingIncludes: {
    "/**": ["./prisma/dev.db"],
    "/og/**": ["./src/app/globals.css", "./public/art/s/**", "./node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff", "./node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-{400,600}-normal.woff", "./node_modules/@fontsource/noto-sans-jp/files/noto-sans-jp-japanese-700-normal.woff"],
  },
  async headers() {
    const headers = [
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      { key: "X-Frame-Options", value: "DENY" },
    ];
    return ["/chat", "/:lang(en|ja)/chat"].map((source) => ({ source, headers }));
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "digi-api.com", pathname: "/images/**" }],
    minimumCacheTTL: 2678400,
    imageSizes: [128],
    deviceSizes: [320],
  },
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
  },
};

export default nextConfig;
