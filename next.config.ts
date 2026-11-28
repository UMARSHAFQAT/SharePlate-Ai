import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Let the dev server's live reload work when the app is opened via the
  // loopback IP or the machine's network address (e.g. testing on a phone).
  allowedDevOrigins: ["127.0.0.1", "192.168.56.1", "192.168.*.*"],
  images: {
    // 90 is used for the hero photo so it stays crisp on high-DPI screens.
    qualities: [75, 90],
  },
};

export default nextConfig;
