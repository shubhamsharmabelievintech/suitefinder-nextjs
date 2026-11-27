import { isMongo } from "../config/data-source.js";
import { getLayout, getHome, getNearby } from "../services/home/index.js";
import { readVisitorLocation } from "../services/home/home.js";
import { searchMarkets } from "../services/listing/market-search.js";
import { readPlans } from "../services/plans/plans.js";
import { fetchVisitorLocation } from "../services/wordpress/home.js";
import { HttpError } from "../utils/errors.js";
import { marketSlug } from "../utils/market.js";
import { query } from "../utils/request.js";

const DEFAULT = { market: "Philadelphia", zip: "19111" };

export const layout = async (_req, res) => res.json({ data: await getLayout() });

export const plans = async (_req, res) => res.json({ data: await readPlans() });

export const home = async (_req, res) => res.json({ data: await getHome() });

export async function nearby(req, res) {
  const slug = query(req, "slug");
  if (!/^[a-z0-9.,%'()-]{1,120}$/i.test(slug)) throw new HttpError(400, { error: "Invalid market" });
  return res.json(await getNearby(slug));
}

/** The visitor's market, from the internet address. Always answers: the default market when it cannot be found. */
export async function visitorLocation(req, res) {
  try {
    const data = await (isMongo() ? readVisitorLocation(req.ip) : fetchVisitorLocation(req.ip));
    const market = data.geocsv || DEFAULT.market;
    return res.json({ market, zip: data.defaultZip || DEFAULT.zip, slug: data.market_slug_from_cms || marketSlug(market) });
  } catch (error) {
    console.error("[location]", error.message);
    return res.json({ ...DEFAULT, slug: marketSlug(DEFAULT.market) });
  }
}

export const markets = async (req, res) => res.json({ results: await searchMarkets(query(req, "q", 80)) });
