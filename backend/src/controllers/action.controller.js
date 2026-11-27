import { currentViewer } from "../middleware/session.js";
import { ActionError, actionContext, recordView, requestTour, sendMessage, toggleFollow } from "../services/location/actions.js";
import { viewerState } from "../services/location/location-page.js";
import { HttpError } from "../utils/errors.js";
import { text } from "../utils/request.js";

const validId = (value) => Number.isInteger(value) && value > 0 && value < 1e10;

function locationId(req) {
  if (!validId(req.body.locationId)) throw new HttpError(400, { message: "Invalid location" });
  return req.body.locationId;
}

/** Button states of the location cards. */
export async function state(req, res) {
  const viewer = await currentViewer(req);
  if (viewer?.role !== "professional") return res.json({ states: {} });
  const ids = [...new Set(Array.isArray(req.body.ids) ? req.body.ids : [])].filter(validId).slice(0, 60);
  const states = await Promise.all(ids.map(async (id) => [id, await viewerState(viewer, id)]));
  return res.json({ states: Object.fromEntries(states) });
}

/** One view per visitor and location in 24 hours. */
export async function view(req, res) {
  const id = locationId(req);
  const viewer = await currentViewer(req);
  return res.json({ counted: await recordView(viewer, id, String(req.ip || "local").slice(0, 45)) });
}

/** An action of a logged-in professional on a location; answers with the new button states. */
const action = (run) =>
  async function locationAction(req, res) {
    const id = locationId(req);
    const viewer = await currentViewer(req);
    if (!viewer) throw new HttpError(401, { message: "Please log in." });
    if (viewer.role !== "professional") throw new HttpError(403, { message: "you are not a professional user!" });
    try {
      const result = await run(await actionContext(viewer, id), req.body);
      return res.json({ ...result, viewer: await viewerState(viewer, id) });
    } catch (error) {
      if (error instanceof ActionError) throw new HttpError(400, { message: error.message });
      throw error;
    }
  };

export const follow = action((context) => toggleFollow(context));
export const message = action((context, body) => sendMessage(context, "dm", text(body.message, 5000)));
export const offer = action((context) => sendMessage(context, "requested"));
export const tour = action((context, body) => requestTour(context, Array.isArray(body.dates) ? body.dates.slice(0, 20).map(String) : []));
