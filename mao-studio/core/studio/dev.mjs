import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");

const server = spawn(process.execPath, ["--watch", path.join(REPO_ROOT, "core/render/server.mjs")], {
  cwd: REPO_ROOT,
  stdio: "inherit",
});

const viteBin = path.join(REPO_ROOT, "node_modules/.bin/vite");
const vite = spawn(viteBin, [], {
  cwd: REPO_ROOT,
  stdio: "inherit",
});

function shutdown() {
  server.kill();
  vite.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
