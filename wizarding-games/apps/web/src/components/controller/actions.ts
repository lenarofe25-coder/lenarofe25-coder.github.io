import { ClientMessage, type DuelSpell, type LobbySpell, type ProfileMessage } from "@wg/shared";
import type { TournamentConnection } from "@/lib/net/connection";

/** Petite vibration de confirmation (Android ; ignorée sans erreur ailleurs). */
export function buzz(pattern: number | number[] = 15): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Pas de vibreur : rien à faire.
  }
}

export function sendProfile(connection: TournamentConnection | null, changes: Omit<ProfileMessage, "aid">): void {
  if (!connection) return;
  buzz(10);
  connection.send(ClientMessage.PROFILE, changes as Record<string, unknown>);
}

export function setReady(connection: TournamentConnection | null, ready: boolean): void {
  if (!connection) return;
  buzz(ready ? [20, 40, 30] : 10);
  connection.send(ClientMessage.READY, { ready });
}

export function castSpell(connection: TournamentConnection | null, spell: LobbySpell | DuelSpell): void {
  if (!connection) return;
  buzz(25);
  connection.send(ClientMessage.SPELL, { spell });
}
