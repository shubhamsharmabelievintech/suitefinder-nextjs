import { withLoader } from "@/components/common/SearchLoader";

const GENERIC = "Something went wrong!! Please try again!";

/**
 * A request of the dashboard: { data } or { error, field, status }. With a body it is a POST. Slow requests show the
 * page loader, except "quiet" ones (refreshing in the background).
 */
export async function dashboardRequest(path, body, { quiet = false } = {}) {
  try {
    const request = fetch(`/api/${path}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
    const response = await (quiet ? request : withLoader(request));
    const data = await response.json().catch(() => ({}));
    return response.ok ? { data } : { error: data.message || GENERIC, field: data.field, status: response.status };
  } catch {
    return { error: GENERIC };
  }
}
