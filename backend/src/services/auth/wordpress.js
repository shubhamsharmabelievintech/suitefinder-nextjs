import { ajaxUrl, wpRest } from "../wordpress/client.js";

// Login through WordPress: the only check with AUTH_SOURCE=wordpress; with "mongodb" it also logs the visitor in to the
// WordPress pages that are not rebuilt yet. The password is only forwarded and is never stored or logged.

export const SESSION_COOKIE = "sf_session"; // the WordPress "logged_in" cookie, for this app's server only
const WP_LOGGED_IN = /^wordpress_logged_in_[a-z0-9]+$/i;

/** The existing WordPress login action. Returns its JSON answer and the cookies it set. */
export async function wordpressLogin(email, password) {
  const response = await fetch(ajaxUrl(), {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({ action: "loginFunction", email, password }),
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
    redirect: "manual",
  });
  const body = await response.text();
  const start = body.indexOf("{");
  if (!response.ok || start < 0) throw new Error(`login request failed (${response.status})`);
  return { result: JSON.parse(body.slice(start, body.lastIndexOf("}") + 1)), cookies: response.headers.getSetCookie() };
}

/** "name=value" of the logged-in cookie among Set-Cookie headers. */
export function loggedInPair(setCookies) {
  for (const header of setCookies) {
    const pair = header.split(";")[0];
    const [name, value] = pair.split("=");
    if (WP_LOGGED_IN.test(name) && value && value !== "+" && value.trim() !== "") return pair;
  }
  return null;
}

export const isSessionValue = (value) => typeof value === "string" && WP_LOGGED_IN.test(value.split("=")[0]) && !/[;\r\n\s]/.test(value);

export function wordpressMe(session) {
  return wpRest("/suitefinder/v1/me", session ? { headers: { Cookie: session }, timeout: 30000 } : { timeout: 30000 });
}

export async function wordpressLogout(session) {
  const response = await fetch(`${process.env.WORDPRESS_API_URL.replace(/\/$/, "")}/suitefinder/v1/logout`, {
    method: "POST",
    headers: { Cookie: session },
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`logout failed (${response.status})`);
  return response.headers.getSetCookie();
}
