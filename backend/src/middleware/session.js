import { isMongoAuth } from "../config/data-source.js";
import { APP_SESSION_COOKIE, sessionUser } from "../services/auth/session.js";
import { readCookie } from "../utils/request.js";

/** The logged-in user of the request, or null. */
export const currentViewer = async (req) => (isMongoAuth() ? sessionUser(readCookie(req, APP_SESSION_COOKIE)) : null);

/** Routes of the professional dashboard; sets req.viewer. */
export async function requireProfessional(req, res, next) {
  const viewer = await currentViewer(req);
  if (!viewer) return res.status(401).json({ message: "Please log in." });
  if (viewer.role !== "professional") return res.status(403).json({ message: "you are not a professional user!" });
  req.viewer = viewer;
  return next();
}

/** Account routes need the MongoDB login. */
export function requireMongoAuth(_req, res, next) {
  if (isMongoAuth()) return next();
  return res.status(404).json({ message: "This is not available with WordPress login." });
}
