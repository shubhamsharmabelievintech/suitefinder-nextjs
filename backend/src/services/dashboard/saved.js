import { remove } from "../location/action-store.js";
import { bannerValues, collection, decode, imageResolver, metaText, sampleImage, siteUrl, termNames } from "../shared.js";

// "Followed" tab of the professional dashboard: the saved locations, three at a time as on the theme.

export const PAGE_SIZE = 3;
const AMENITIES_SHOWN = 3;

function card(doc, image, site) {
  const meta = doc.meta ?? {};
  const zip = metaText(meta.zip_acf);
  const address = [metaText(meta.address1_acf), metaText(meta.address2_acf), termNames(doc, "city")[0], termNames(doc, "state")[0], zip && zip.padStart(5, "0").slice(0, 5)]
    .filter(Boolean)
    .map(decode)
    .join(", ");
  const amenities = termNames(doc, "Features_amenities");
  const pictures = [...bannerValues(meta), meta.main_image_acf, meta.image_1_acf, meta.image_2_acf, meta.image_3_acf];
  return {
    id: doc._id,
    name: decode(doc.title),
    url: `/locations/${doc.slug}`,
    brand: decode(metaText(meta.brand_name_acf)),
    address,
    neighborhood: decode(metaText(meta.neighborhood_acf)),
    image: pictures.map((value) => image(value)?.url).find((url) => url && url !== "null") ?? sampleImage(site),
    statuses: termNames(doc, "location-status"),
    suiteTypes: termNames(doc, "Suite_types"),
    amenities: amenities.slice(0, AMENITIES_SHOWN),
    moreAmenities: Math.max(amenities.length - AMENITIES_SHOWN, 0),
    sff: metaText(meta.subscription_name) === "sff",
  };
}

/** { total, items } of the published locations the user follows, oldest first. */
export async function listSaved(userId, offset = 0) {
  const rows = await (await collection("savedLocations")).find({ user_id: userId }, { projection: { location_id: 1 } }).sort({ _id: 1 }).toArray();
  const ids = [...new Set(rows.map((row) => Number(row.location_id)))];
  const locations = await collection("locations");
  const visible = new Set((await locations.find({ _id: { $in: ids }, status: "publish" }, { projection: { _id: 1 } }).toArray()).map((doc) => doc._id));
  const listed = ids.filter((id) => visible.has(id));
  const page = listed.slice(offset, offset + PAGE_SIZE);
  const docs = await locations.find({ _id: { $in: page } }).toArray();
  const site = await siteUrl();
  const image = await imageResolver(
    docs.flatMap((doc) => [...bannerValues(doc.meta), doc.meta?.main_image_acf, doc.meta?.image_1_acf, doc.meta?.image_2_acf, doc.meta?.image_3_acf]),
    site,
    { onlyAvailable: true },
  );
  return { total: listed.length, items: page.map((id) => card(docs.find((doc) => doc._id === id), image, site)) };
}

/** Stops following; works also for a location that is no longer published. */
export async function unfollow(userId, locationId) {
  const ids = await remove("savedLocations", { user_id: userId, location_id: locationId });
  if (ids.length) await remove("activities", { global_id: { $in: ids }, category: "Follow", user_id: userId });
}
