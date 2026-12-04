import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

/**
 * En développement, Next refuse les ressources demandées depuis une autre origine que « localhost ».
 * Les téléphones ouvrent le site par l'adresse réseau de l'ordinateur : on autorise toutes les plages
 * d'adresses privées (l'adresse peut changer en cours de soirée, après une reconnexion au Wi-Fi),
 * plus les adresses actuelles de la machine. Sans effet sur la version de production (`npm run start:all`).
 */
const lanHosts = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n!.address);

const nextConfig: NextConfig = {
  transpilePackages: ["@wg/shared"],
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local", ...lanHosts],
  poweredByHeader: false,
};

export default nextConfig;
