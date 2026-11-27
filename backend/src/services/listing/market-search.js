import { isMongo } from "../../config/data-source.js";
import { readMarketRecords } from "../home/home.js";
import { fetchMarketRecords } from "../wordpress/home.js";
import { marketSlug } from "../../utils/market.js";

// The market list is several MB, so it is kept in server memory and only matches are sent to the browser.
const TTL_MS = 60 * 60 * 1000;
let cache = { at: 0, promise: null };

function records() {
  if (!cache.promise || Date.now() - cache.at > TTL_MS) {
    cache = {
      at: Date.now(),
      promise: (isMongo() ? readMarketRecords() : fetchMarketRecords())
        .then((data) => (Array.isArray(data?.market_record) ? data.market_record : []))
        .catch((error) => {
          cache = { at: 0, promise: null };
          throw error;
        }),
    };
  }
  return cache.promise;
}

/** Same matching as performSearch() in the theme: all words must occur; numbers match the start; best rank first. */
export async function searchMarkets(query) {
  const text = query.toLowerCase().trim();
  if (!text) return [];
  const words = text.split(/\s+/);
  const numeric = /^\d+$/.test(text);
  const matches = (await records()).filter((item) => {
    const terms = String(item.query_terms || "").toLowerCase();
    return numeric ? terms.startsWith(text) : words.every((word) => terms.includes(word));
  });
  return matches
    .sort((a, b) => Number(b.rank) - Number(a.rank))
    .slice(0, 30)
    .map((item) => ({
      label: item.results,
      market: item.market_selected,
      zip: item.zip_selected,
      slug: marketSlug(item.market_selected),
    }));
}
