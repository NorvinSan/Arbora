import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false, // Otherwise `next dev` writes an AGENTS.md whenever an AI agent starts it.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
