"use client";

import type { JoinOptions } from "@wg/shared";
import { useEffect, useState, useSyncExternalStore } from "react";
import { TournamentConnection, acquireConnection, releaseConnection, type ConnectionView } from "./connection.ts";

const IDLE_VIEW: ConnectionView = {
  status: "connecting",
  message: null,
  code: 0,
  snapshot: null,
  playerId: null,
  lastRejection: null, secret: null,
};
const noop = () => () => undefined;

/**
 * Se connecte à une salle tant que le composant est affiché.
 * `options` est relu à chaque (re)connexion ; passer `null` pour ne pas se connecter.
 */
export function useTournament(
  roomCode: string,
  role: "host" | "display" | "viewer" | "player",
  options: (() => JoinOptions) | null,
  { persistent = role === "player" } = {},
): { view: ConnectionView; connection: TournamentConnection | null } {
  const [connection, setConnection] = useState<TournamentConnection | null>(null);
  const enabled = options !== null;

  useEffect(() => {
    if (!enabled || !options) return;
    const key = `${role}:${roomCode}`;
    const conn = acquireConnection(key, () => new TournamentConnection(roomCode, options, persistent));
    setConnection(conn);
    return () => {
      releaseConnection(key);
      setConnection(null);
    };
    // `options` est une fabrique : on ne se reconnecte pas à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, role, enabled, persistent]);

  const view = useSyncExternalStore(
    connection ? connection.subscribe : noop,
    connection ? connection.getView : () => IDLE_VIEW,
    () => IDLE_VIEW,
  );
  return { view, connection };
}
