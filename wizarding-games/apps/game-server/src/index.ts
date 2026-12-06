import { createServer, type Server as HttpServer } from "node:http";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ROOM_NAME } from "@wg/shared";
import express from "express";
import { readConfig, type ServerConfig } from "./config.ts";
import { lanAddresses } from "./http/lan.ts";
import { registerRoutes } from "./http/routes.ts";
import { TournamentRoom } from "./rooms/TournamentRoom.ts";

export interface RunningGameServer {
  gameServer: Server;
  httpServer: HttpServer;
  port: number;
  stop(): Promise<void>;
}

/** Démarre le serveur de jeu (HTTP + WebSocket sur le même port). Utilisé par le binaire et par les tests. */
export async function startGameServer(config: ServerConfig): Promise<RunningGameServer> {
  const app = express();
  app.set("trust proxy", config.trustProxy);
  registerRoutes(app, config);
  const httpServer = createServer(app);

  const gameServer = new Server({
    transport: new WebSocketTransport({ server: httpServer, pingInterval: 3000, pingMaxRetries: 2 }),
    greet: false,
    gracefullyShutdown: false,
  });
  gameServer.define(ROOM_NAME, TournamentRoom);
  await gameServer.listen(config.port, config.host);

  const address = httpServer.address();
  const port = typeof address === "object" && address ? address.port : config.port;
  return {
    gameServer,
    httpServer,
    port,
    stop: () => gameServer.gracefullyShutdown(false),
  };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const config = readConfig();
  const running = await startGameServer(config);
  console.log(`⚡ The Wizarding Games : serveur de jeu sur le port ${running.port}`);
  for (const a of lanAddresses()) {
    console.log(`   réseau local (${a.name}${a.likely ? "" : ", virtuelle"}) : http://${a.address}:${running.port}`);
  }
  const shutdown = async () => {
    await running.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
