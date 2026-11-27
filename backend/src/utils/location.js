const text = (value) => String(value ?? "").trim();
const number = (value) => {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Keeps only what the listing shows. The WordPress response also contains owner e-mail addresses and user IDs,
 * which must never reach the browser (and are not stored).
 */
export function toListingLocation(item) {
  const data = item?.locationFullData ?? {};
  const header = data.header ?? {};
  const address = data.addressSection ?? {};
  const map = data.locationMap ?? {};
  return {
    id: Number(data.locationId),
    name: text(data.locationName),
    url: text(data.locationURL),
    plan: text(data.location_subscription_name),
    brand: text(header.locBrand),
    rating: number(header.rating),
    reviews: number(header.reviews) ?? 0,
    distance: number(header.distance),
    suiteTypes: Array.isArray(header.suiteTypes) ? header.suiteTypes.map(text).filter(Boolean) : [],
    image: text(header.imageUrl),
    imageCount: number(header.imageCount) ?? 0,
    address: text(address.address),
    city: text(address.cityName),
    state: text(address.stateName),
    lat: number(map.latitude),
    lng: number(map.longitude),
  };
}
