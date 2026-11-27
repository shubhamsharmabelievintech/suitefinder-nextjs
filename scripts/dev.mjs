// Starts the backend (port 4000) and the frontend (port 3000) together. Ctrl+C stops both.
import { spawn } from "node:child_process";

const children = ["backend", "frontend"].map((part) => spawn(`npm --prefix ${part} run dev`, { stdio: "inherit", shell: true }));
let stopping = false;
for (const child of children) {
  child.on("exit", (code) => {
    if (stopping) return;
    stopping = true;
    for (const other of children) if (other !== child) other.kill();
    process.exitCode = code ?? 1;
  });
}
