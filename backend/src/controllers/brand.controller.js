import { readBrandLocations, readBrandPage } from "../services/brand/brand.js";
import { HttpError } from "../utils/errors.js";
import { query } from "../utils/request.js";

export const page = async (req, res) => res.json({ data: await readBrandPage(req.params.slug) });

/** Locations of a brand in the visitor's market (public data). */
export async function locations(req, res) {
  const { slug } = req.params;
  const market = query(req, "market", 120);
  if (!/^[a-z0-9%_-]{1,200}$/i.test(slug) || !market) throw new HttpError(400, { error: "Invalid request" });
  const data = await readBrandLocations(slug, market);
  if (!data) throw new HttpError(404, { error: "Not found" });
  return res.json(data);
}
