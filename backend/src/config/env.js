// Settings come from environment variables (backend/.env, see .env.example).

const REQUIRED = ["MONGODB_URI", "SITE_URL"];

export function loadEnv(env = process.env) {
  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length) throw new Error(`Missing settings: ${missing.join(", ")} (see backend/.env.example).`);
  const origins = (env.ALLOWED_ORIGINS || env.SITE_URL)
    .split(",")
    .map((value) => value.trim().replace(/\/$/, ""))
    .filter(Boolean);
  return {
    port: Number(env.PORT) || 4000,
    host: env.HOST || "127.0.0.1", // only reachable from this computer; the website proxies to it
    allowedOrigins: new Set(origins),
  };
}
