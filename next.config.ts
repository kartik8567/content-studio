import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The sandbox is its own root; without this, Next walks up and adopts the
  // production repo's lockfile as the workspace root.
  turbopack: { root: __dirname },
};

export default nextConfig;
