import type { NextConfig } from "next";

const backend = process.env.NEUROTRACE_API_URL?.trim().replace(/\/+$/, "")
  || (process.env.VERCEL ? undefined : "http://127.0.0.1:8765");
const config: NextConfig = {
  poweredByHeader: false,
  experimental: { proxyClientMaxBodySize: 13 * 1024 * 1024, proxyTimeout: 30_000, mcpServer: false },
  distDir: process.env.NEUROTRACE_DEV === "1" ? ".next-dev" : ".next",
  async rewrites() {
    return { beforeFiles: backend ? [{ source: "/api/v1/:path*", destination: `${backend}/api/v1/:path*` }] : [] };
  },
};
export default config;
