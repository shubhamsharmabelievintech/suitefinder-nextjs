import { ajaxUrl, wpRest } from "./client.js";

/** Existing core REST API: the market taxonomy term behind a listing URL. */
export const fetchMarketTerm = (slug) => wpRest(`/wp/v2/market?slug=${encodeURIComponent(slug)}&_fields=id,name,slug,count`);

/** Existing AJAX action used by the WordPress listing page (all locations of one market). */
export async function fetchMarketLocations(termId, marketName) {
  const response = await fetch(ajaxUrl(), {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({
      action: "load_mlp_location",
      term_id: String(termId),
      market_name: marketName,
      market_zipLat: "",
      market_zipLng: "",
    }),
    signal: AbortSignal.timeout(90000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`load_mlp_location failed: ${response.status}`);
  return response.json();
}
