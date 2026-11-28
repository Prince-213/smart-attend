import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";

// Absolute project root — avoids Turbopack picking C:\Users\user when a parent lockfile exists
const projectRoot =
  typeof __dirname !== "undefined"
    ? path.resolve(__dirname)
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)));

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
