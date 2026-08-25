import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Local-only tool (see DEVPLAN.md non-goals) accessed via either hostname during dev.
  allowedDevOrigins: ["localhost", "127.0.0.1"],
};

export default nextConfig;
