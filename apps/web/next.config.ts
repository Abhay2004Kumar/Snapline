import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  async rewrites() {
    // The first Vercel deployment can serve the game before Render is provisioned.
    const api=process.env.API_ORIGIN?.trim().replace(/\/+$/,"") ||
      (process.env.VERCEL ? "" : "http://127.0.0.1:4000");
    if(!api)return [];
    return [{source:"/api/:path*",destination:api+"/api/:path*"}];
  },
  // Keep PostCSS workers in-process on hosts that block loopback sockets.
  experimental: { turbopackPluginRuntimeStrategy: "workerThreads" },
};
export default config;
