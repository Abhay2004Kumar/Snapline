import type { NextConfig } from "next";

const config: NextConfig = {
  // The browser opens its socket directly to the public API origin.
  env: {NEXT_PUBLIC_ROOM_ORIGIN:process.env.API_ORIGIN?new URL(process.env.API_ORIGIN).origin:""},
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
