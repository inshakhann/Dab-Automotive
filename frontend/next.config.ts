import type { NextConfig } from "next";
const config: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["socket.io-client"],
  devIndicators: false,
  poweredByHeader: false,
  webpack(config) {
    if (process.env.DAB_LOW_DISK === "1") config.cache = false;
    return config;
  },
};
export default config;
