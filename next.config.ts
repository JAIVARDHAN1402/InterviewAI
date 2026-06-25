import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Voice/TTS logic runs once-only side effects on mount; StrictMode's
  // double-invoke in dev fires them twice (2 questions, broken audio).
  reactStrictMode: false,
};

export default nextConfig;
