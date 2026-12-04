import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

/** En développement, Next refuse les ressources demandées depuis une autre origine : on autorise les adresses du réseau local (téléphones). */
const lanHosts = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n!.address);

const nextConfig: NextConfig = {
  transpilePackages: ["@wg/shared"],
  allowedDevOrigins: lanHosts,
  poweredByHeader: false,
};

export default nextConfig;
