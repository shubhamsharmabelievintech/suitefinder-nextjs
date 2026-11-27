
const DEFAULT_TIMEOUT_MS = 60000;

function baseUrl() {
  const url = process.env.WORDPRESS_API_URL;
  if (!url) throw new Error("WORDPRESS_API_URL is not set (see .env.example).");
  return url.replace(/\/$/, "");
}

/** admin-ajax.php lives next to wp-json: <site>/wp-admin/admin-ajax.php */
export function ajaxUrl() {
  return baseUrl().replace(/\/wp-json$/, "/wp-admin/admin-ajax.php");
}

export async function fetchJson(url, { timeout = DEFAULT_TIMEOUT_MS, headers } = {}) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", ...headers },
    signal: AbortSignal.timeout(timeout),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`WordPress request failed: ${response.status} ${new URL(url).pathname}`);
  }
  return response.json();
}

export function wpRest(path, options) {
  return fetchJson(`${baseUrl()}${path}`, options);
}
