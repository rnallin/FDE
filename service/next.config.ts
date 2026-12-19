import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // Vercel already sends this one; other hosts may not
        { key: "Strict-Transport-Security", value: "max-age=63072000" },
        // another site must not frame the console and trick a person into approving
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
};

export default nextConfig;
