import { isMongo } from "../../config/data-source.js";
import { toListingLocation } from "../../utils/location.js";
import { fetchMarketLocations, fetchMarketTerm } from "../wordpress/listing.js";
import { readCityState } from "./city.js";
import { readMarket, readMarketLocations } from "./market.js";

// Listing page data from MongoDB, or from WordPress with DATA_SOURCE=wordpress.

export const MARKET_PREFIX = "salon-suites-for-rent-in-";
export const CITY_PREFIX = "salon-suites-and-chairs-for-rent-in-";

/** City page of the listing; null when there is none. These pages are only available with MongoDB data. */
export async function getCityState(slug) {
  // some imported addresses contain a space ("...-lake charles-la")
  const name = slug.replace(/%20/g, " ");
  if (!isMongo() || !name.startsWith(CITY_PREFIX) || !/^[a-z0-9 -]{1,150}$/.test(name)) return null;
  return readCityState(name);
}

/** null = no such market. */
export async function getMarket(slug) {
  if (!slug.startsWith(MARKET_PREFIX) || !/^[a-z0-9-]{1,150}$/.test(slug)) return null;
  if (isMongo()) return readMarket(slug);
  const terms = await fetchMarketTerm(slug);
  const term = Array.isArray(terms) ? terms.find((item) => item.slug === slug) : null;
  return term ? { id: term.id, name: term.name, slug: term.slug } : null;
}

export async function getMarketLocations(termId, name) {
  if (isMongo()) return readMarketLocations(termId);
  const response = await fetchMarketLocations(termId, name);
  if (!response?.success || !Array.isArray(response.data?.locations)) throw new Error("Unexpected listing response");
  return response.data.locations.map(toListingLocation).filter((item) => item.id);
}
