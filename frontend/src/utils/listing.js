const shuffle = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};
const byDistance = (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity);
const PINNED_ID = 26549; // same fixed first card as the theme

/** "Best" order of the theme: Fave (by distance), then Standard and Free in random order, then the rest. */
export function bestOrder(locations) {
  const group = (plan) => locations.filter((item) => item.plan === plan);
  const fave = group("sff")
    .sort(byDistance)
    .sort((a, b) => (a.id === PINNED_ID ? -1 : b.id === PINNED_ID ? 1 : 0));
  const others = locations.filter((item) => !["sff", "smm", "Free"].includes(item.plan));
  return [...fave, ...shuffle(group("smm")), ...shuffle(group("Free")), ...others];
}

export const SORTS = [
  { key: "best", label: "Best", ascending: true },
  { key: "distance", label: "Distance", ascending: true },
  { key: "rating", label: "Rating", ascending: false },
  { key: "name", label: "A to Z", ascending: true },
];

export function sortLocations(locations, { key, ascending }) {
  if (key === "best") return locations;
  const compare = {
    distance: byDistance,
    rating: (a, b) => (a.rating ?? 0) - (b.rating ?? 0),
    name: (a, b) => a.name.localeCompare(b.name),
  }[key];
  return [...locations].sort((a, b) => (ascending ? compare(a, b) : compare(b, a)));
}

export function filterLocations(locations, { cities, brands, distance }) {
  return locations.filter(
    (item) =>
      (cities.length === 0 || cities.includes(item.city)) &&
      (brands.length === 0 || brands.includes(item.brand)) &&
      (!distance || (item.distance ?? Infinity) <= distance),
  );
}

export const brandSlug = (name) => name.trim().toLowerCase().replace(/\s+/g, "-");

export const uniqueValues = (locations, field) =>
  [...new Set(locations.map((item) => item[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
