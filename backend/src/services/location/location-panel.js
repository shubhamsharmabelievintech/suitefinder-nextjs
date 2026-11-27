import { viewerState, withScheme } from "./location-page.js";
import { bannerValues, collection, decode, imageResolver, metaText, sampleImage, siteUrl, termNames } from "../shared.js";

// Data of the side panel of the listing page, as load_mlp_location() prepares it for mlp-single-location.js.
// Owner e-mail addresses and user IDs are not returned.

const CHECKED = "/theme/location/img/checked.png";

const host = (url) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
};

export async function readLocationPanel(id, viewer) {
  const doc = await (await collection("locations")).findOne({ _id: id, status: "publish", "meta.hide_status": { $exists: false } });
  if (!doc) return null;
  const meta = doc.meta ?? {};
  const site = await siteUrl();

  // location_images_fun(): banner pictures and the floor plan, otherwise the sample picture
  const values = [...bannerValues(meta), meta.floor_plan_image];
  const image = await imageResolver(values, site, { onlyAvailable: true });
  const images = values.map((value) => image(value)?.url).filter(Boolean);

  const city = termNames(doc, "city")[0] ?? "";
  const state = termNames(doc, "state")[0] ?? "";
  let zip = metaText(meta.zip_acf);
  zip = zip.length < 5 ? zip.padStart(5, "0") : zip.slice(0, 5);
  const street = [metaText(meta.address1_acf), metaText(meta.address2_acf), city, state, zip].filter(Boolean).map(decode);
  const neighborhood = decode(metaText(meta.neighborhood_acf));

  const amenityTerms = [...(doc.terms?.Features_amenities ?? [])].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const icons = await (await collection("terms")).find({ termId: { $in: amenityTerms.map((term) => term.termId) } }, { projection: { termId: 1, meta: 1 } }).toArray();
  const iconImage = await imageResolver(icons.map((term) => term.meta?.amenities_icons), site, { onlyAvailable: true });
  const professionals = termNames(doc, "Professionals_encouraged");

  const facebook = metaText(meta.facebook_link);
  const instagram = metaText(meta.instagram_link);
  const plan = metaText(meta.subscription_name);

  return {
    id: doc._id,
    images: images.length ? images : [sampleImage(site)],
    sample: !images.length, // no own picture: the panel keeps the sample picture of the card
    suiteTypes: [...termNames(doc, "Suite_types"), ...termNames(doc, "location-status")],
    address: `${street.join(", ")} ${neighborhood}`.trim(),
    website: host(metaText(meta.website_url_acf)),
    instagram: instagram ? withScheme(instagram, "https://www.instagram.com/") : "",
    facebook: facebook ? (facebook.includes("https://m.facebook.com/") ? facebook : withScheme(facebook, "https://www.facebook.com/")) : "",
    description: decode(metaText(meta.add_location_description).replace(/<(script|style)\b[\s\S]*?<\/(script|style)>/gi, "").replace(/<[^>]*>/g, "")).trim(),
    amenities: [
      {
        title: "Amenities",
        items: amenityTerms.map((term) => ({ name: decode(term.name), icon: iconImage(icons.find((item) => item.termId === term.termId)?.meta?.amenities_icons)?.url ?? CHECKED })),
      },
      { title: "Professionals Welcome", items: professionals.map((name) => ({ name, icon: CHECKED })) },
    ].filter((group) => group.items.length),
    map: {
      lat: parseFloat(metaText(meta.latitude_acf)) || null,
      lng: parseFloat(metaText(meta.longitude_acf)) || null,
      address: [...street, decode(metaText(meta.market_acf))].filter(Boolean).join(", "),
    },
    // the theme hides the offer, follow and bottom buttons for unclaimed Sola locations
    hideActions: !plan && decode(metaText(meta.brand_name_acf)) === "Sola Salon Studios",
    viewer: await viewerState(viewer, doc._id),
  };
}
