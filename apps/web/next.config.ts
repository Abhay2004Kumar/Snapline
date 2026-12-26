import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  async rewrites() {
    const api=process.env.API_ORIGIN || "http://127.0.0.1:4000";
    return [{source:"/api/:path*",destination:api+"/api/:path*"}];
  },
  // Keep PostCSS workers in-process on hosts that block loopback sockets.
  experimental: { turbopackPluginRuntimeStrategy: "workerThreads" },
};
export default config;
