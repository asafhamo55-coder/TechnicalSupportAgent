import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The playbooks-seed Inngest function reads Markdown playbooks from disk at runtime.
  outputFileTracingIncludes: {
    "/api/inngest": ["./src/lib/ai/playbooks/*.md"],
  },
};

export default nextConfig;
