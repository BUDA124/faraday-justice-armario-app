import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: [
    "sharp",
    "onnxruntime-web",
    "@imgly/background-removal",
  ],
  outputFileTracingIncludes: {
    "/api/remove-bg": [
      "./public/models/u2netp.onnx",
      "./node_modules/onnxruntime-web/dist/*.wasm",
      "./node_modules/onnxruntime-web/dist/*.mjs",
      "./node_modules/onnxruntime-web/dist/*.js",
    ],
  },
  webpack: (config, { isServer }) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      crypto: false,
    };

    if (isServer) {
      const externals = Array.isArray(config.externals) ? config.externals : [];
      externals.push("@imgly/background-removal", "onnxruntime-web", "sharp");
      config.externals = externals;
    }

    return config;
  },
};

export default nextConfig;
