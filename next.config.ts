import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
