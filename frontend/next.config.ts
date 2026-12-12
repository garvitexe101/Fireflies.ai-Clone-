import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    // On Vercel Services, top-level vercel.json routes /api/* directly to FastAPI.
    if (process.env.VERCEL && !process.env.API_URL && !process.env.NEXT_PUBLIC_API_URL) {
      return [];
    }
    const apiBase =
      process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
    return [
      {
        source: "/api/:path*",
        destination: `${apiBase}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
