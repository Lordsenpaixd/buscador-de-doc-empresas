import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ioredis só é usado no servidor e apenas quando REDIS_URL está definido.
  serverExternalPackages: ["ioredis"],
  poweredByHeader: false,
};

export default nextConfig;
