import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=()",
  },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  distDir: process.env.HALO_NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["ffmpeg-static"],
  logging: {
    // Avoid writing passwords and CAPTCHA tokens from auth actions to the terminal.
    serverFunctions: false,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/store",
        destination: "/decorate",
        permanent: false,
      },
      {
        source: "/orbits",
        destination: "/home",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
