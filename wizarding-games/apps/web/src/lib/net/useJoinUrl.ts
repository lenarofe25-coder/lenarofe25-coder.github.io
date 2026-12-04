"use client";

import type { LanAddress } from "@wg/shared";
import { useCallback, useEffect, useState } from "react";
import { buildJoinUrl, fetchNetworkInfo, isLocalPage } from "./endpoints";

/** Adresse réseau choisie par l'hôte sur cet ordinateur (partagée entre le panneau hôte et l'écran télé). */
const STORAGE_KEY = "wg:lan-address";

function readChoice(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Lien d'invitation (et donc QR code) d'une salle.
 * - Page ouverte avec une vraie adresse : ce lien est utilisé tel quel.
 * - Page ouverte sur « localhost » : on interroge le serveur pour connaître les adresses réseau de
 *   l'ordinateur ; la plus probable est utilisée, sauf si l'hôte en a choisi une autre.
 *   Le choix est mémorisé et l'écran télé (autre onglet) se met à jour aussitôt.
 */
export function useJoinUrl(roomCode: string) {
  const [addresses, setAddresses] = useState<LanAddress[]>([]);
  const [choice, setChoice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setChoice(readChoice());
    if (!isLocalPage()) {
      setReady(true);
      return;
    }
    let cancelled = false;
    fetchNetworkInfo()
      .then((info) => !cancelled && setAddresses(info.interfaces ?? info.lanAddresses.map((address) => ({ name: "", address, likely: true }))))
      .catch(() => undefined)
      .finally(() => !cancelled && setReady(true));
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && setChoice(e.newValue);
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const choose = useCallback((address: string) => {
    setChoice(address);
    try {
      localStorage.setItem(STORAGE_KEY, address);
    } catch {
      // Stockage indisponible : le choix vaut pour cet onglet seulement.
    }
  }, []);

  const current = addresses.find((a) => a.address === choice)?.address ?? addresses[0]?.address;
  const joinUrl = ready ? buildJoinUrl(roomCode, current) : "";
  return { joinUrl, addresses, current, choose, local: ready && isLocalPage() };
}
