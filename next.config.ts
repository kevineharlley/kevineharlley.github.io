import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  experimental: {
    agentUpgrade: "security",
    optimizePackageImports: ["react-icons", "@react-three/drei"],
    useTypeScriptCli: true,
  },
};

export default nextConfig;
