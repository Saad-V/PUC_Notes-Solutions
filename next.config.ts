import type { NextConfig } from "next";

const preview = process.env.PUC_BUILD_MODE === "preview";
const nextConfig: NextConfig = {
  output: "export",
  ...(preview ? { distDir: "out-preview" } : {}),
};

export default nextConfig;
