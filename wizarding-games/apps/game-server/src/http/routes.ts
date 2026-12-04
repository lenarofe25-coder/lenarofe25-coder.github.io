import { networkInterfaces } from "node:os";
import { matchMaker } from "@colyseus/core";
import express, { type Application, type NextFunction, type Request, type Response } from "express";
import {
  ROOM_NAME,
  generateRoomCode,
  isRoomCode,
  normalizeRoomCode,
  type CreateRoomResponse,
  type NetworkInfoResponse,
  type RoomStatusResponse,
} from "@wg/shared";
import type { ServerConfig } from "../config.ts";
import { hashSecret, newSecret } from "../rooms/identity.ts";
import type { TournamentCreateOptions, TournamentRoom } from "../rooms/TournamentRoom.ts";

/** Codes en cours d'attribution : évite que deux créations simultanées tirent le même code. */
const reservingCodes = new Set<string>();

async function allocateRoomCode(): Promise<string> {
  for (let attempt = 0; attempt < 200; attempt++) {
    const code = generateRoomCode();
    if (reservingCodes.has(code)) continue;
    const existing = await matchMaker.query({ roomId: code });
    if (existing.length === 0) return code;
  }
  throw new Error("Impossible de trouver un code de salle libre.");
}

export function lanAddresses(): string[] {
  const result: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === "IPv4" && !net.internal) result.push(net.address);
    }
  }
  return result;
}

export function registerRoutes(app: Application, config: ServerConfig): void {
  // Limite de créations de salles par adresse IP (évite qu'un script en crée des milliers).
  const createdByIp = new Map<string, number[]>();
  const rateLimited = (ip: string): boolean => {
    const now = Date.now();
    const recent = (createdByIp.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
    const limited = recent.length >= config.roomCreationsPer10Min;
    if (!limited) recent.push(now);
    createdByIp.set(ip, recent);
    return limited;
  };

  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && (config.allowedOrigins.length === 0 || config.allowedOrigins.includes(origin))) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: "4kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, time: Date.now() });
  });

  app.get("/api/network", (_req, res) => {
    const body: NetworkInfoResponse = { lanAddresses: lanAddresses(), serverPort: config.port };
    res.json(body);
  });

  app.post("/api/rooms", async (req, res) => {
    if (rateLimited(req.ip ?? "unknown")) {
      res.status(429).json({ error: "Trop de salles créées, réessaie dans quelques minutes." });
      return;
    }
    let code: string | undefined;
    try {
      code = await allocateRoomCode();
      reservingCodes.add(code);
      const hostKey = newSecret();
      const options: TournamentCreateOptions = { roomCode: code, hostKeyHash: hashSecret(hostKey), timeScale: config.timeScale };
      await matchMaker.createRoom(ROOM_NAME, options);
      const body: CreateRoomResponse = { roomCode: code, hostKey };
      res.status(201).json(body);
    } catch (error) {
      console.error("Création de salle impossible", error);
      res.status(500).json({ error: "Création de la salle impossible." });
    } finally {
      if (code) reservingCodes.delete(code);
    }
  });

  app.get("/api/rooms/:code", async (req, res) => {
    const roomCode = normalizeRoomCode(String(req.params.code));
    if (!isRoomCode(roomCode)) {
      const body: RoomStatusResponse = { roomCode, exists: false };
      res.status(404).json(body);
      return;
    }
    try {
      const status = await matchMaker.remoteRoomCall<TournamentRoom>(roomCode, "publicStatus");
      res.json(status satisfies RoomStatusResponse);
    } catch {
      const body: RoomStatusResponse = { roomCode, exists: false };
      res.status(404).json(body);
    }
  });

}
