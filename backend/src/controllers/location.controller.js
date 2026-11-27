import { currentViewer } from "../middleware/session.js";
import { readLocationPage } from "../services/location/location-page.js";
import { readLocationPanel } from "../services/location/location-panel.js";
import { HttpError } from "../utils/errors.js";

/** Everything the single location page shows, including the button states of the logged-in visitor. */
export async function page(req, res) {
  const viewer = await currentViewer(req).catch(() => null);
  return res.json({ data: await readLocationPage(req.params.slug, viewer) });
}

/** Details of one location for the side panel of the listing page. */
export async function panel(req, res) {
  const { id } = req.params;
  if (!/^\d{1,10}$/.test(id)) throw new HttpError(400, { error: "Invalid location" });
  const viewer = await currentViewer(req).catch(() => null);
  const data = await readLocationPanel(Number(id), viewer);
  if (!data) throw new HttpError(404, { error: "Not found" });
  return res.json(data);
}
