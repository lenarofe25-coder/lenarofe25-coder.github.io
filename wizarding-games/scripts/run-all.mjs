// Lance le serveur de jeu et le site ensemble (Windows, macOS, Linux). Usage : node scripts/run-all.mjs dev|start
import { spawn } from "node:child_process";

const mode = process.argv[2] === "start" ? "start" : "dev";
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const children = ["@wg/game-server", "@wg/web"].map((workspace) =>
  spawn(npm, ["run", mode, "--workspace", workspace], { stdio: "inherit", shell: process.platform === "win32" }),
);

let stopping = false;
const stop = (code = 0) => {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  setTimeout(() => process.exit(code), 500);
};
for (const child of children) child.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
