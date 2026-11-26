/**
 * Norway Financial Insights - Unified Dev Runner
 * Starts both the FastAPI Python Backend and Vite Frontend concurrently with unified logging.
 */
import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Locate python executable in .venv or system PATH
function getPythonExecutable() {
  const isWindows = process.platform === "win32";
  const venvPythonWin = path.join(__dirname, ".venv", "Scripts", "python.exe");
  const venvPythonUnix = path.join(__dirname, ".venv", "bin", "python");

  if (isWindows && fs.existsSync(venvPythonWin)) {
    return venvPythonWin;
  }
  if (!isWindows && fs.existsSync(venvPythonUnix)) {
    return venvPythonUnix;
  }
  return isWindows ? "python" : "python3";
}

const pythonCmd = getPythonExecutable();
const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

console.log("\x1b[36m%s\x1b[0m", "==================================================");
console.log("\x1b[36m%s\x1b[0m", "  🚀 Launching Norway Company Leaderboard Stack   ");
console.log("\x1b[36m%s\x1b[0m", "==================================================");
console.log(`Backend Python: \x1b[33m${pythonCmd}\x1b[0m`);
console.log(`Backend API:    \x1b[32mhttp://127.0.0.1:8000\x1b[0m`);
console.log(`Frontend Vite:  \x1b[35mhttp://localhost:5173\x1b[0m`);
console.log("\x1b[36m%s\x1b[0m", "--------------------------------------------------");

// 1. Spawn FastAPI Backend
const backend = spawn(
  pythonCmd,
  ["-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "8000", "--reload"],
  {
    cwd: __dirname,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PYTHONUNBUFFERED: "1" }
  }
);

backend.stdout.on("data", (data) => {
  process.stdout.write(`\x1b[36m[BACKEND]\x1b[0m ${data}`);
});

backend.stderr.on("data", (data) => {
  process.stderr.write(`\x1b[33m[BACKEND]\x1b[0m ${data}`);
});

backend.on("close", (code) => {
  console.log(`\x1b[31m[BACKEND] exited with code ${code}\x1b[0m`);
});

// 2. Spawn Vite Frontend
const frontend = spawn(
  npmCmd,
  ["run", "dev"],
  {
    cwd: path.join(__dirname, "frontend"),
    stdio: ["ignore", "pipe", "pipe"],
    shell: isWindows
  }
);

frontend.stdout.on("data", (data) => {
  process.stdout.write(`\x1b[35m[FRONTEND]\x1b[0m ${data}`);
});

frontend.stderr.on("data", (data) => {
  process.stderr.write(`\x1b[35m[FRONTEND]\x1b[0m ${data}`);
});

frontend.on("close", (code) => {
  console.log(`\x1b[31m[FRONTEND] exited with code ${code}\x1b[0m`);
});

// Clean termination
function cleanup() {
  console.log("\n\x1b[33mStopping backend and frontend processes...\x1b[0m");
  try {
    if (backend && !backend.killed) {
      if (isWindows && backend.pid) {
        spawn("taskkill", ["/pid", backend.pid.toString(), "/f", "/t"]);
      } else {
        backend.kill("SIGTERM");
      }
    }
  } catch (e) {}

  try {
    if (frontend && !frontend.killed) {
      if (isWindows && frontend.pid) {
        spawn("taskkill", ["/pid", frontend.pid.toString(), "/f", "/t"]);
      } else {
        frontend.kill("SIGTERM");
      }
    }
  } catch (e) {}

  process.exit(0);
}

process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);
