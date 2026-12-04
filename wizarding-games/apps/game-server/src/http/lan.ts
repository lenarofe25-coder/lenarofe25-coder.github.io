import { networkInterfaces } from "node:os";
import type { LanAddress } from "@wg/shared";

/** Interfaces virtuelles (Docker, machines virtuelles, VPN) : jamais joignables par un téléphone du salon. */
const VIRTUAL = /docker|^br-|veth|virbr|vmnet|vbox|vethernet|wsl|hyper-v|utun|^tun|^tap|zt|tailscale|hamachi|ham\d|wg\d|loopback/i;

/** Rang d'une adresse : plus petit = plus probablement le Wi-Fi ou l'Ethernet de la maison. */
function rank({ name, address }: { name: string; address: string }): number {
  const virtual = VIRTUAL.test(name) ? 100 : 0;
  if (address.startsWith("192.168.")) return virtual + 0;
  if (address.startsWith("10.")) return virtual + 1;
  const m = /^172\.(\d+)\./.exec(address);
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return virtual + 2;
  return virtual + 3;
}

/**
 * Adresses IPv4 de cette machine sur le réseau local, de la plus probable à la moins probable.
 * Les adresses de bouclage et les adresses auto-attribuées (169.254.x.x) sont écartées.
 */
export function rankLanAddresses(list: { name: string; address: string }[]): LanAddress[] {
  return list
    .filter((a) => !a.address.startsWith("127.") && !a.address.startsWith("169.254."))
    .map((a, i) => ({ ...a, score: rank(a), i }))
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .map(({ name, address, score }) => ({ name, address, likely: score < 100 }));
}

export function lanAddresses(): LanAddress[] {
  const raw: { name: string; address: string }[] = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const net of list ?? []) if (net.family === "IPv4" && !net.internal) raw.push({ name, address: net.address });
  }
  return rankLanAddresses(raw);
}
