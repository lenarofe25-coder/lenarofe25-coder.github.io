import { describe, expect, it } from "vitest";
import { rankLanAddresses } from "../src/http/lan.ts";

describe("adresse réseau à afficher dans le QR code", () => {
  it("place le Wi-Fi de la maison avant Docker, les VPN et les machines virtuelles", () => {
    const ranked = rankLanAddresses([
      { name: "docker0", address: "172.17.0.1" },
      { name: "vEthernet (WSL)", address: "172.29.48.1" },
      { name: "utun3", address: "10.8.0.2" },
      { name: "Wi-Fi", address: "192.168.1.24" },
      { name: "eth0", address: "10.0.0.12" },
    ]);
    expect(ranked.map((a) => a.address)).toEqual(["192.168.1.24", "10.0.0.12", "10.8.0.2", "172.17.0.1", "172.29.48.1"]);
    expect(ranked.filter((a) => a.likely).map((a) => a.name)).toEqual(["Wi-Fi", "eth0"]);
  });

  it("écarte le bouclage et les adresses auto-attribuées", () => {
    const ranked = rankLanAddresses([
      { name: "en0", address: "169.254.10.3" },
      { name: "lo", address: "127.0.0.1" },
      { name: "en1", address: "192.168.0.10" },
    ]);
    expect(ranked.map((a) => a.address)).toEqual(["192.168.0.10"]);
  });
});
