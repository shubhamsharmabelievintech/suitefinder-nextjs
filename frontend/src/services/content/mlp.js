import "server-only";
import { cacheLife } from "next/cache";
import { apiData } from "@/lib/api";

// Data access for the listing page.

export const MARKET_PREFIX = "salon-suites-for-rent-in-";
export const CITY_PREFIX = "salon-suites-and-chairs-for-rent-in-";

async function cachedCityState(slug) {
  "use cache";
  cacheLife("minutes");
  return apiData(`/listing/city-states/${encodeURIComponent(slug)}`);
}

/** City page of the listing; null when there is none. */
export async function getCityState(slug) {
  // some imported addresses contain a space ("...-lake charles-la")
  if (!slug.replace(/%20/g, " ").startsWith(CITY_PREFIX) || slug.length > 200) return null;
  return cachedCityState(slug);
}

async function cachedMarket(slug) {
  "use cache";
  cacheLife("minutes");
  return apiData(`/listing/markets/${encodeURIComponent(slug)}`);
}

async function cachedLocations(termId, name) {
  "use cache";
  cacheLife("minutes");
  return apiData(`/listing/markets/${termId}/locations?name=${encodeURIComponent(name)}`);
}

/** null = no such market. Throws when the backend cannot be reached. */
export async function getMarket(slug) {
  if (!slug.startsWith(MARKET_PREFIX) || !/^[a-z0-9-]{1,150}$/.test(slug)) return null;
  return cachedMarket(slug);
}

export async function getMarketListing(market) {
  try {
    return await cachedLocations(market.id, market.name);
  } catch (error) {
    console.error(`[content] listing ${market.slug} unavailable:`, error.message);
    return null;
  }
}
