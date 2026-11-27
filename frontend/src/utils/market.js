/** "Austin, TX" -> "salon-suites-for-rent-in-austin-tx" (same replacements as the theme's search script). */
export function marketSlug(market) {
  const name = String(market || "")
    .toLowerCase()
    .replace(", ", "-")
    .replace(" - ", "-")
    .replace(/\s+/g, "-");
  return `salon-suites-for-rent-in-${name}`;
}
