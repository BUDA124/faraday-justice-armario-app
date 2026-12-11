import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@imgly/background-removal", "onnxruntime-web"],
  webpack: (config, { isServer }) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      crypto: false,
    };

    if (isServer) {
      const externals = Array.isArray(config.externals) ? config.externals : [];
      externals.push("@imgly/background-removal", "onnxruntime-web");
      config.externals = externals;
    }

    return config;
  },
};

export default nextConfig;
