import type { NextConfig } from "next";

const apiUrl = process.env.DAB_API_URL?.replace(/\/$/, "");

const config: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["socket.io-client"],
  devIndicators: false,
  poweredByHeader: false,
  async rewrites() {
    if (!apiUrl) return [];
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
  webpack(config) {
    if (process.env.DAB_LOW_DISK === "1") config.cache = false;
    return config;
  },
};

export default config;
