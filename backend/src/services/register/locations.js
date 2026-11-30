import { collection, decode, metaText, termNames } from "../shared.js";

// Step three: locations that nobody has registered yet (load_locations).

const FREE = {
  status: "publish",
  "meta.user_claim_id": { $in: [null, ""] },
  "meta.subscription_name": { $in: [null, ""] },
};
const FIELDS = { title: 1, terms: 1, "meta.zip_acf": 1, "meta.address1_acf": 1 };

const shape = (doc) => ({
  id: doc._id,
  title: decode(doc.title),
  market: termNames(doc, "market")[0] ?? "",
  address: decode(metaText(doc.meta?.address1_acf)),
  city: termNames(doc, "city")[0] ?? "",
  state: termNames(doc, "state")[0] ?? "",
  zip: metaText(doc.meta?.zip_acf),
});

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Up to 50 locations whose name or ZIP code contains the text. */
export async function searchLocations(text) {
  if (!text) return [];
  const pattern = { $regex: escape(text), $options: "i" };
  const docs = await (await collection("locations"))
    .find({ ...FREE, $or: [{ title: pattern }, { "meta.zip_acf": pattern }] }, { projection: FIELDS })
    .sort({ title: 1, _id: 1 })
    .limit(50)
    .toArray();
  return docs.map(shape);
}

/** The location when it can still be registered, otherwise null. */
export async function freeLocation(id) {
  if (!Number.isInteger(id) || id <= 0) return null;
  return (await collection("locations")).findOne({ ...FREE, _id: id });
}

export const describeLocation = shape;
