import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  distDir: process.env.HALO_NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["ffmpeg-static"],
  async redirects() {
    return [
      {
        source: "/orbits",
        destination: "/home",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
