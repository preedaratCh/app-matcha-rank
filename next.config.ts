import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Read from disk when the app starts (src/db/connect.ts), so the build cannot find them by itself.
  outputFileTracingIncludes: { "/*": ["./drizzle/**/*"] },
};

export default nextConfig;
