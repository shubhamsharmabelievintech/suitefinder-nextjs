// The demo site on Render is one web service: the website answers on the public port and the API runs next to it,
// reachable only from inside the service.
//
//   node scripts/demo/server.mjs build     builds the website (the API runs meanwhile)
//   node scripts/demo/server.mjs start     runs both
import { spawn } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

const mode = process.argv[2];
if (!["build", "start"].includes(mode)) throw new Error('Use "build" or "start".');
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set.");

const siteUrl = (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
if (!siteUrl) throw new Error("SITE_URL is not set.");
const publicPort = process.env.PORT || "10000";
const apiPort = process.env.API_PORT || "4000"; // must be the same for build and start

const env = {
  ...process.env,
  NODE_ENV: "production",
  SITE_URL: siteUrl,
  DATA_SOURCE: "mongodb",
  AUTH_SOURCE: "mongodb",
  AUTH_WORDPRESS_BRIDGE: "false",
  MAIL_MODE: "outbox", // the demo sends no e-mail or SMS
  OTP_TEST_CODE: process.env.OTP_TEST_CODE || "1234", // so the signup can be shown without SMS
  BACKEND_URL: `http://127.0.0.1:${apiPort}`,
  DEMO_SITE: "1",
  NEXT_PUBLIC_SITE_URL: siteUrl,
  NEXT_PUBLIC_WORDPRESS_URL: "",
};

const children = [];
let stopping = false;
// Node is started directly (no shell), so stopping a child really stops it.
function run(args, { cwd = root, extra = {} } = {}) {
  const child = spawn(process.execPath, args, { cwd, stdio: "inherit", env: { ...env, ...extra } });
  children.push(child);
  return child;
}
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exit(code);
}
const healthy = () => fetch(`${env.BACKEND_URL}/api/health`, { signal: AbortSignal.timeout(5000) }).then((response) => response.ok, () => false);

if (await healthy()) throw new Error(`Port ${apiPort} is already used by another API. Stop it or set API_PORT.`);
const api = run(["--env-file-if-exists=.env", "src/server.js"], { cwd: join(root, "backend"), extra: { PORT: apiPort, HOST: "127.0.0.1" } });
api.on("exit", (code) => stop(code || 1));

for (let attempt = 0; ; attempt++) {
  if (await healthy()) break;
  if (attempt >= 60) {
    console.error("The API did not become ready. Check MONGODB_URI and the network access list of the database.");
    stop(1);
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

const options = mode === "build" ? ["build"] : ["start", "-p", publicPort, "-H", "0.0.0.0"];
const web = run(["node_modules/next/dist/bin/next", ...options], { cwd: join(root, "frontend") });
web.on("exit", (code) => stop(code ?? 1));

for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => stop(0));
