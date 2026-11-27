import { currentViewer } from "../middleware/session.js";
import { listNotifications } from "../services/notifications/notifications.js";
import { HttpError } from "../utils/errors.js";

export async function list(req, res) {
  const viewer = await currentViewer(req);
  if (!viewer) throw new HttpError(401, { message: "Please log in." });
  return res.json({ items: await listNotifications(viewer) });
}
