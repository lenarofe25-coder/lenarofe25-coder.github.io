import type { NextConfig } from "next";

// Export statique : l'application est servie par GitHub Pages sous /year2027.
// BASE_PATH peut être vidé (BASE_PATH= npm run build) pour un hébergement à la racine.
const basePath = process.env.BASE_PATH ?? "/year2027";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  devIndicators: false,
};

export default nextConfig;
