import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["socket.io-client"],
  devIndicators: false,
  poweredByHeader: false,
  // /api goes through app/api/[...route]/route.ts, which sets the session cookie.
  // Do not add a rewrite for it here: rewrites run first and would bypass sign-in.
  webpack(config) {
    if (process.env.DAB_LOW_DISK === "1") config.cache = false;
    return config;
  },
};

export default config;
