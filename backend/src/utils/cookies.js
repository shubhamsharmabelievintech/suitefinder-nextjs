import { SESSION_COOKIE } from "../services/auth/wordpress.js";

export function sessionCookie(value, name = SESSION_COOKIE) {
  const secure = process.env.NODE_ENV === "production" && process.env.SESSION_COOKIE_INSECURE !== "true";
  const base = `${name}=${value ? encodeURIComponent(value) : ""}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
  return value ? base : `${base}; Max-Age=0`; // session cookie, as WordPress uses without "remember"
}

export const setCookies = (res, cookies) => cookies.length && res.append("Set-Cookie", cookies);
