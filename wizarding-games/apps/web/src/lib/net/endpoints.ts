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

/** Vrai si la page est ouverte sur « localhost » : un téléphone ne pourrait pas suivre ce lien tel quel. */
export function isLocalPage(): boolean {
  return typeof window !== "undefined" && LOCAL_HOSTNAMES.has(window.location.hostname);
}

/**
 * Lien d'invitation pour une salle. Si la page a été ouverte sur « localhost », on remplace l'hôte
 * par l'adresse réseau de la machine (`lanAddress`, choisie par l'hôte ou la plus probable).
 */
export function buildJoinUrl(roomCode: string, lanAddress?: string): string {
  const path = `/join/${roomCode}`;
  const configured = process.env.NEXT_PUBLIC_PUBLIC_WEB_URL;
  if (configured) return configured.replace(/\/$/, "") + path;
  const { protocol, port, origin } = window.location;
  if (!isLocalPage() || !lanAddress) return `${origin}${path}`;
  return `${protocol}//${lanAddress}${port ? `:${port}` : ""}${path}`;
}
