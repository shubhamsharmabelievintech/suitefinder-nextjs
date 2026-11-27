/** A trimmed string of the request body, never longer than max; "" for anything else. */
export const text = (value, max = 200) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export const query = (req, name, max = 200) => (typeof req.query[name] === "string" ? req.query[name].slice(0, max) : "");

export function readCookie(req, name) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at < 0 || part.slice(0, at).trim() !== name) continue;
    const value = part.slice(at + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return undefined;
}
