import "server-only";
import { cacheLife } from "next/cache";
import { api, apiData } from "@/lib/api";

// Data access for the homepage (the backend reads MongoDB or WordPress). Components only use this module.
// Errors are thrown inside the cached functions (so failures are not cached)
// and turned into null for the UI by the safe* wrappers.

async function cachedLayout() {
  "use cache";
  cacheLife("minutes");
  return apiData("/pages/layout");
}

async function cachedHome() {
  "use cache";
  cacheLife("minutes");
  return apiData("/pages/home");
}

async function cachedNearby(slug) {
  "use cache";
  cacheLife("minutes");
  return api(`/nearby?slug=${encodeURIComponent(slug)}`);
}

async function safe(label, load) {
  try {
    return await load();
  } catch (error) {
    console.error(`[content] ${label} unavailable:`, error.message);
    return null;
  }
}

export const getLayout = () => safe("layout", cachedLayout);
export const getHomeContent = () => safe("home", cachedHome);
export const getNearbyLocations = (slug) => safe("nearby", () => cachedNearby(slug));
