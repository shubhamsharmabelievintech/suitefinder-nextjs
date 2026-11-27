import { getCityState, getMarket, getMarketLocations } from "../services/listing/index.js";
import { readCity } from "../services/listing/city.js";
import { HttpError } from "../utils/errors.js";
import { query } from "../utils/request.js";

export const cityState = async (req, res) => res.json({ data: await getCityState(req.params.slug) });

export const market = async (req, res) => res.json({ data: await getMarket(req.params.slug) });

export async function marketLocations(req, res) {
  if (!/^\d{1,10}$/.test(req.params.id)) throw new HttpError(400, { error: "Invalid market" });
  return res.json({ data: await getMarketLocations(Number(req.params.id), query(req, "name")) });
}

/** The /city/<name> pages. */
export async function city(req, res) {
  const { slug } = req.params;
  const page = Math.min(Math.max(parseInt(query(req, "page", 10), 10) || 1, 1), 1000);
  return res.json({ data: /^[a-z0-9%_-]{1,200}$/i.test(slug) ? await readCity(slug, page) : null });
}
