import { fetchJson, ajaxUrl, wpRest } from "./client.js";

export const fetchLayout = () => wpRest("/suitefinder/v1/layout");
export const fetchHome = () => wpRest("/suitefinder/v1/home");
export const fetchNearby = (slug) => wpRest(`/suitefinder/v1/nearby?slug=${encodeURIComponent(slug)}`);

/** Existing AJAX action: market and ZIP for the visitor's IP (JSON). */
export const fetchVisitorLocation = (ip) =>
  fetchJson(`${ajaxUrl()}?action=location_Ip`, { headers: ip ? { "X-Forwarded-For": ip } : undefined });

/** Existing AJAX action: every market / ZIP record (large, several MB). */
export const fetchMarketRecords = () => fetchJson(`${ajaxUrl()}?action=get_marketData`, { timeout: 120000 });
