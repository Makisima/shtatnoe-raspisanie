import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  devIndicators: false,
  typescript: {
    ignoreBuildErrors: false,  // ← ВКЛЮЧИТЬ ПРОВЕРКУ ТИПОВ
  },
  reactStrictMode: true,
};

export default nextConfig;