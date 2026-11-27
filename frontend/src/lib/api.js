import "server-only";

// Calls of the Express backend made while a page is rendered on the server. (The browser uses the same API
// through /api on this website, see next.config.mjs.)

const BACKEND = (process.env.BACKEND_URL || "http://127.0.0.1:4000").replace(/\/$/, "");

export async function api(path, { headers } = {}) {
  const response = await fetch(`${BACKEND}/api${path}`, { headers, signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Backend answered ${response.status} for ${path.split("?")[0]}`);
  return response.json();
}

/** Endpoints that answer { data }: the data, or null when there is no such thing. */
export const apiData = async (path, options) => (await api(path, options)).data;
