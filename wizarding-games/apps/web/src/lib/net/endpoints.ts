import type { CreateRoomResponse, NetworkInfoResponse, RoomStatusResponse } from "@wg/shared";

const DEFAULT_SERVER_PORT = 2567;

/**
 * Adresse du serveur de jeu. Par défaut : la machine qui sert la page, port 2567.
 * C'est le cas normal d'une soirée en réseau local : l'ordinateur de la télé fait tourner
 * le site et le serveur, et les téléphones ouvrent http://<ip-de-l-ordinateur>:3000.
 */
export function gameServerUrl(): string {
  const configured = process.env.NEXT_PUBLIC_GAME_SERVER_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (typeof window === "undefined") return `http://localhost:${DEFAULT_SERVER_PORT}`;
  return `${window.location.protocol}//${window.location.hostname}:${DEFAULT_SERVER_PORT}`;
}

async function readJson<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok && res.status !== 404) throw new Error(body.error ?? `Erreur serveur (${res.status})`);
  return body;
}

export async function createRoom(): Promise<CreateRoomResponse> {
  const res = await fetch(`${gameServerUrl()}/api/rooms`, { method: "POST" });
  return readJson<CreateRoomResponse>(res);
}

export async function fetchRoomStatus(roomCode: string): Promise<RoomStatusResponse> {
  const res = await fetch(`${gameServerUrl()}/api/rooms/${encodeURIComponent(roomCode)}`, { cache: "no-store" });
  return readJson<RoomStatusResponse>(res);
}

export async function fetchNetworkInfo(): Promise<NetworkInfoResponse> {
  const res = await fetch(`${gameServerUrl()}/api/network`, { cache: "no-store" });
  return readJson<NetworkInfoResponse>(res);
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * Lien d'invitation à afficher sur la télé. Si l'écran a été ouvert sur « localhost »,
 * ce lien serait inutilisable par les téléphones : on le remplace par l'adresse locale de la machine.
 */
export async function resolveJoinUrl(roomCode: string): Promise<string> {
  const path = `/join/${roomCode}`;
  const configured = process.env.NEXT_PUBLIC_PUBLIC_WEB_URL;
  if (configured) return configured.replace(/\/$/, "") + path;
  const { protocol, hostname, port } = window.location;
  if (!LOCAL_HOSTNAMES.has(hostname)) return `${window.location.origin}${path}`;
  try {
    const info = await fetchNetworkInfo();
    const ip = info.lanAddresses[0];
    if (ip) return `${protocol}//${ip}${port ? `:${port}` : ""}${path}`;
  } catch {
    // Serveur injoignable : on garde l'adresse actuelle, l'écran signalera la déconnexion.
  }
  return `${window.location.origin}${path}`;
}
