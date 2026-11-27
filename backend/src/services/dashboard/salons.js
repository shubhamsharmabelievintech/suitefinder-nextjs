import { bannerValues, collection, decode, imageResolver, metaText, sampleImage, siteUrl, termNames } from "../shared.js";

// "My Salons" tab of the professional (my-offer-card.php and template_myoffer_card.php).

const DAY = 86400000;
const TOUR_WAIT = 30 * DAY; // "Tour Requested" is shown this long

/** The moment an offer ends: "14 days", "2 weeks" or "1 month" after it was sent; null when it has no duration. */
export function offerEnd(sentAt, duration) {
  const match = String(duration ?? "").trim().match(/^(\d{1,4})\s*(day|week|month|year)s?$/i);
  if (!match || !sentAt) return null;
  const [amount, unit] = [Number(match[1]), match[2].toLowerCase()];
  const end = new Date(sentAt);
  if (unit === "day") end.setTime(end.getTime() + amount * DAY);
  if (unit === "week") end.setTime(end.getTime() + amount * 7 * DAY);
  if (unit === "month") end.setUTCMonth(end.getUTCMonth() + amount);
  if (unit === "year") end.setUTCFullYear(end.getUTCFullYear() + amount);
  return end;
}

const unique = (rows) => [...new Set(rows.map((row) => Number(row.location_id)))];

/** The offer shown on an archived card: the first one the location ticked. */
async function offerOf(locationId) {
  const offer = await (await collection("instaoffer")).findOne({ location_id: { $in: [locationId, String(locationId)] } });
  if (!offer) return null;
  const detail = await (await collection("instaofferdetails")).find({ insta_id: { $in: [offer._id, String(offer._id)] }, checked_details: "yes" }).sort({ _id: 1 }).limit(1).next();
  return { duration: offer.duration_time, detail };
}

async function cards(ids, user) {
  const docs = await (await collection("locations")).find({ _id: { $in: ids }, status: { $in: ["publish", "draft"] }, "meta.hide_status": { $ne: "yes" } }).toArray();
  const site = await siteUrl();
  const pictures = (meta) => {
    const banner = bannerValues(meta);
    return banner.length ? banner : [meta?.main_image_acf, meta?.image_1_acf, meta?.image_2_acf, meta?.image_3_acf].filter((value) => metaText(value) && metaText(value) !== "null");
  };
  const image = await imageResolver(docs.flatMap((doc) => pictures(doc.meta)), site, { onlyAvailable: true });
  const tours = await (await collection("tourRequests"))
    .find({ user_id: user.id, location_id: { $in: ids }, updated_at: { $gte: new Date(Date.now() - TOUR_WAIT) } }, { projection: { location_id: 1 } })
    .toArray();
  const toured = new Set(unique(tours));

  return new Map(
    docs.map((doc) => {
      const meta = doc.meta ?? {};
      const found = pictures(meta).map((value) => image(value)?.url).filter(Boolean);
      const rating = parseFloat(metaText(meta.google_rating)) || 0;
      return [
        doc._id,
        {
          id: doc._id,
          name: decode(doc.title),
          url: doc.status === "publish" ? `/locations/${doc.slug}` : "",
          brand: decode(metaText(meta.brand_name_acf)),
          address: [metaText(meta.address1_acf), metaText(meta.market_acf) || termNames(doc, "market")[0]].filter(Boolean).map(decode).join(", "),
          image: found[0] ?? sampleImage(site),
          imageCount: found.length,
          rating: rating > 0 ? rating.toFixed(1) : "",
          reviews: rating > 0 ? metaText(meta.google_rating_count) : "",
          tourRequested: toured.has(doc._id),
        },
      ];
    }),
  );
}

/** The five sections of the tab; each is a list of cards. */
export async function listSalons(user) {
  const messages = await collection("messages");
  const [accepted, requests, saved, tours] = await Promise.all([
    messages.find({ to_user_id: user.id, insta_offer: { $ne: null }, subject: /heres your offer/i }).sort({ created_at: -1, _id: -1 }).toArray(),
    messages.find({ from_user_id: user.id, insta_offer: 0, subject: /requested/i }, { projection: { location_id: 1 } }).sort({ created_at: -1, _id: -1 }).toArray(),
    (await collection("savedLocations")).find({ user_id: user.id }, { projection: { location_id: 1 } }).sort({ _id: 1 }).toArray(),
    (await collection("tourRequests")).find({ user_id: user.id }, { projection: { location_id: 1 } }).sort({ _id: -1 }).toArray(),
  ]);

  const answered = new Set(unique(accepted));
  const waiting = unique(requests).filter((id) => !answered.has(id));

  const reserved = [];
  const archived = [];
  for (const message of accepted) {
    const id = Number(message.location_id);
    const offer = await offerOf(id);
    const end = offerEnd(message.created_at, offer?.duration);
    if (!end) continue; // like the theme, an offer without a duration is listed nowhere
    if (end >= new Date()) reserved.push({ id });
    else archived.push({ id, offer: offer.detail, end });
  }

  const card = await cards([...new Set([...waiting, ...unique(saved), ...unique(tours), ...reserved.map((item) => item.id), ...archived.map((item) => item.id)])], user);
  // "status": the words on the first button; "answered": it opens the conversation
  const list = (items, status, answeredCard = false) =>
    items.filter((item) => card.has(item.id)).map((item) => ({ ...card.get(item.id), status, answered: answeredCard }));
  const plain = (ids) => list(ids.map((id) => ({ id })), "Offer pending");

  return {
    requested: plain(waiting),
    followed: plain(unique(saved)),
    touring: plain(unique(tours)),
    reserved: list(reserved, "Offer Requested", true),
    archived: archived
      .filter((item) => card.has(item.id))
      .map((item) => ({
        ...card.get(item.id),
        status: "Accepted Offer",
        answered: true,
        offer: item.offer
          ? {
              amount: String(item.offer.rent_from_amount ?? ""),
              terms: `per ${item.offer.rent_from_duration ?? ""} for ${item.offer.minimum_rental_period_days ?? ""} ${item.offer.minimum_rental_period_duration ?? ""}`.trim(),
              validity: "Expired",
            }
          : null,
      })),
  };
}
