import { bannerValues, collection, decode, imageResolver, metaText, safeHtml, sampleImage, settings, siteUrl, termNames } from "../shared.js";

// Data of the single location page, following single-loc-desktop-view-new.php and single-loc-mobile-view.php.
// Only what the page shows is returned: owner e-mail addresses and user IDs stay on the server.

const DAY = 24 * 60 * 60 * 1000;
const CARD_FIELDS = {
  title: 1, slug: 1, createdAt: 1, terms: 1,
  "meta.latitude_acf": 1, "meta.longitude_acf": 1, "meta.main_image_acf": 1, "meta.brand_name_acf": 1, "meta.suite_types": 1,
  "meta.subscription_name": 1, "meta.subscription_id": 1, "meta.tour_action": 1,
};

export const withScheme = (url, base) => (url.includes(base) ? url : base + url);
const path = (slug) => `/locations/${slug}`;

/** The theme's distance in miles, rounded to one decimal. */
function miles(a, b) {
  const rad = (v) => ((parseFloat(metaText(v)) || 0) * Math.PI) / 180;
  const [lat1, lon1, lat2, lon2] = [rad(a.latitude_acf), rad(a.longitude_acf), rad(b.latitude_acf), rad(b.longitude_acf)];
  const cos = Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(lon1 - lon2);
  const result = Math.round(((Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI) * 60 * 1.1515 * 10) / 10;
  return Number.isFinite(result) ? result : 0;
}

/** "subscription_name" of the plan post a location points to (the theme's sff test on this page). */
async function planNames(docs) {
  const ids = [...new Set(docs.map((doc) => Number(metaText(doc.meta?.subscription_id))).filter(Boolean))];
  const plans = ids.length ? await (await collection("plans")).find({ _id: { $in: ids } }, { projection: { "meta.subscription_name": 1 } }).toArray() : [];
  const byId = new Map(plans.map((plan) => [plan._id, metaText(plan.meta?.subscription_name)]));
  return (doc) => byId.get(Number(metaText(doc.meta?.subscription_id))) ?? "";
}

/** Cards of the "nearby" and "recently viewed" sliders. */
async function cards(entries, site, { brand, sffFromPlan = false } = {}) {
  const docs = entries.map((entry) => entry.doc);
  const image = await imageResolver(docs.flatMap((doc) => bannerValues(doc.meta)).concat(docs.map((doc) => doc.meta.main_image_acf)), site, { onlyAvailable: true });
  const plan = sffFromPlan ? await planNames(docs) : (doc) => metaText(doc.meta.subscription_name);
  return entries.map(({ doc, distance }) => ({
    id: doc._id,
    name: decode(doc.title),
    url: path(doc.slug),
    brand: brand ?? decode(metaText(doc.meta.brand_name_acf)),
    image:
      bannerValues(doc.meta).map((value) => image(value)).find(Boolean)?.url ?? image(doc.meta.main_image_acf)?.url ?? sampleImage(site),
    statuses: termNames(doc, "location-status"),
    sff: plan(doc) === "sff",
    tourNow: metaText(doc.meta.tour_action) === "On",
    suiteTypes: metaText(doc.meta.suite_types) ? metaText(doc.meta.suite_types).split(",") : [],
    amenities: termNames(doc, "Features_amenities"),
    distance,
  }));
}

/** Ten closest; the theme indexes the list by distance, so only one location per distance is kept. */
function closest(docs, from, sortKey) {
  const byDistance = new Map();
  for (const doc of docs) {
    const distance = miles(from, doc.meta);
    byDistance.set(distance, { doc, distance });
  }
  return [...byDistance.values()].sort((a, b) => sortKey(a.distance) - sortKey(b.distance)).filter((entry) => entry.distance !== 0).slice(0, 10);
}

async function brandOf(meta, site) {
  const id = metaText(meta.brand_id);
  if (!id) return null;
  const brand = await (await collection("brands")).find({ status: "publish", "meta.brand_id": id }).sort({ createdAt: -1 }).limit(1).next();
  if (!brand) return null;
  const image = await imageResolver([brand.meta.logo_upload], site, { onlyAvailable: true });
  const drive = metaText(brand.meta.brand_logo_url).split("/d/")[1]?.split("/")[0];
  return {
    logo: image(brand.meta.logo_upload)?.url ?? (drive ? `https://drive.google.com/uc?export=view&id=${drive}` : ""),
    website: metaText(brand.meta.website_url),
    short: safeHtml(metaText(brand.meta.header_paragraph)),
    url: `/brands/${brand.slug}`,
  };
}

/** "Featured Article" list chosen for the location, by priority. */
async function articlesOf(meta, site) {
  const chosen = Object.values(meta.activeArticle ?? {})
    .filter((entry) => entry && typeof entry === "object" && entry.post_ID)
    .sort((a, b) => a.priority - b.priority);
  if (!chosen.length) return [];
  const ids = chosen.map((entry) => Number(entry.post_ID));
  const found = [];
  for (const name of ["articles", "otherContent", "pages"]) {
    found.push(...(await (await collection(name)).find({ _id: { $in: ids }, status: "publish" }).toArray()));
  }
  const image = await imageResolver(found.map((doc) => doc.meta?._thumbnail_id), site);
  return ids
    .map((id) => found.find((doc) => doc._id === id))
    .filter(Boolean)
    .map((doc) => {
      const text = decode(String(doc.content).replace(/<!--[\s\S]*?-->|\[[^\]]*\]|<[^>]*>/g, " ")).trim();
      const words = text.split(/\s+/).filter(Boolean);
      return {
        id: doc._id,
        title: decode(doc.title),
        url: `/${doc.slug}`,
        image: image(doc.meta?._thumbnail_id)?.url ?? sampleImage(site),
        readTime: `${Math.ceil(words.filter((word) => /[a-z]/i.test(word)).length / 200)} min read`,
        excerpt: `${decode(doc.excerpt).trim() || words.slice(0, 55).join(" ") + (words.length > 55 ? " […]" : "")}...`,
      };
    });
}

/** What depends on who is looking (read only). */
export async function viewerState(viewer, locationId) {
  const state = { role: viewer?.role ?? null, following: false, tourRequested: false, pricingRequested: false, owner: false };
  if (!viewer) return state;
  const user = viewer.id;
  state.following = Boolean(await (await collection("savedLocations")).findOne({ user_id: user, location_id: locationId }, { projection: { _id: 1 } }));
  if (viewer.role === "professional") {
    const tour = await (await collection("tourRequests")).find({ user_id: user, location_id: locationId }).sort({ created_at: -1 }).limit(1).next();
    const updated = tour?.updated_at ? new Date(tour.updated_at).getTime() : null;
    state.tourRequested = Boolean(tour && updated && updated >= Date.now() - 30 * DAY);
    const since = new Date(new Date().setUTCHours(0, 0, 0, 0) - 14 * DAY);
    state.pricingRequested = Boolean(
      await (await collection("messages")).findOne(
        { from_user_id: user, location_id: locationId, created_at: { $gte: since }, subject: /requested/i },
        { projection: { _id: 1 } },
      ),
    );
  }
  if (viewer.role === "location" || viewer.role === "FreeUser") {
    state.owner = Boolean(await (await collection("payment")).findOne({ user_id: user, location_id: locationId }, { projection: { _id: 1 } }));
  }
  return state;
}

async function recentlyViewed(viewer, from, site) {
  if (viewer?.role !== "professional") return null;
  const rows = await (await collection("recentlyViewed")).find({ user_id: viewer.id }, { projection: { location_id: 1 } }).sort({ _id: -1 }).toArray();
  const ids = [...new Set(rows.map((row) => Number(row.location_id)))].slice(0, 10);
  const docs = await (await collection("locations")).find({ _id: { $in: ids }, status: "publish" }).toArray();
  const byDistance = new Map();
  for (const doc of ids.map((id) => docs.find((item) => item._id === id)).filter(Boolean)) {
    const distance = miles(from, doc.meta);
    byDistance.set(distance, { doc, distance });
  }
  return cards([...byDistance.values()], site);
}

/** null when there is no such published location; { hidden: true } when the theme would send visitors away. */
export async function readLocationPage(slug, viewer) {
  if (!/^[a-z0-9%_-]{1,200}$/i.test(slug)) return null;
  const locations = await collection("locations");
  const doc = await locations.findOne({ slug, status: "publish" });
  if (!doc) return null;
  const meta = doc.meta ?? {};
  if (metaText(meta.hide_status) === "yes") return { hidden: true };

  const site = await siteUrl();
  const options = await settings(["options_youtube_video_paid_on"]);
  const paidVideoOnly = [options.options_youtube_video_paid_on ?? []].flat().includes("yes");

  const city = termNames(doc, "city")[0] ?? "";
  const state = termNames(doc, "state")[0] ?? "";
  const market = termNames(doc, "market").join(", ");
  const marketTerm = market ? await (await collection("terms")).findOne({ taxonomy: "market", name: { $in: [market, market.replace(/&/g, "&amp;")] } }) : null;
  let zip = metaText(meta.zip_acf);
  zip = zip.length < 5 ? zip.padStart(5, "0") : zip.slice(0, 5);
  const address1 = decode(metaText(meta.address1_acf));
  const address2 = decode(metaText(meta.address2_acf));
  const neighborhood = decode(metaText(meta.neighborhood_acf));
  const brandName = decode(metaText(meta.brand_name_acf));
  const claimed = metaText(meta.subscription_id);
  const planName = (await planNames([doc]))(doc);
  const metaPlan = metaText(meta.subscription_name);

  // pictures
  const imageValues = [meta.main_image_acf, meta.image_1_acf, meta.image_2_acf, meta.image_3_acf];
  const image = await imageResolver([...bannerValues(meta), ...imageValues, meta.floor_plan_image], site, { onlyAvailable: true });
  const resolve = (values) => values.map((value) => image(value)?.url).filter((url) => url && url !== "null");
  let images = resolve(bannerValues(meta));
  if (!images.length) images = resolve(imageValues);
  if (!images.length) images = [sampleImage(site)];
  const floorImage = image(meta.floor_plan_image)?.url ?? "";
  const video = metaText(meta.youtube_link).match(/[?&]v=([\w-]{5,20})/)?.[1] ?? "";

  // contacts
  let website = metaText(meta.website_url_acf);
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
  const facebook = metaText(meta.facebook_link);
  const instagram = metaText(meta.instagram_link);

  const offer = await (await collection("instaoffer")).findOne({ location_id: { $in: [doc._id, String(doc._id)] } });

  const amenityTerms = [...(doc.terms?.Features_amenities ?? [])].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const icons = await (await collection("terms")).find({ termId: { $in: amenityTerms.map((term) => term.termId) } }, { projection: { termId: 1, meta: 1 } }).toArray();
  const iconImage = await imageResolver(icons.map((term) => term.meta?.amenities_icons), site);

  // nearby lists
  const query = { status: "publish", _id: { $ne: doc._id }, "meta.market_acf": market };
  const collation = { locale: "en", strength: 2 };
  const brandDocs = await locations.find({ ...query, "meta.brand_name_acf": metaText(meta.brand_name_acf) }, { collation }).sort({ createdAt: -1, _id: -1 }).toArray();
  const otherDocs = await locations
    .find({ status: "publish", "meta.market_acf": market, _id: { $nin: brandDocs.map((item) => item._id) } }, { collation })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return {
    id: doc._id,
    slug: doc.slug,
    name: decode(doc.title),
    seoDescription: decode(metaText(meta._yoast_wpseo_metadesc)),
    market: { name: market, slug: marketTerm?.slug ?? "" },
    statuses: termNames(doc, "location-status"),
    sff: planName === "sff",
    sola: brandName === "Sola Salon Studios",
    claimed: Boolean(claimed),
    unclaimed: !metaText(meta.user_claim_id),
    plan: metaPlan,
    website,
    facebook: facebook ? (facebook.includes("https://m.facebook.com/") ? facebook : withScheme(facebook, "https://www.facebook.com/")) : "",
    instagram: instagram ? withScheme(instagram, "https://www.instagram.com/") : "",
    address: { line1: address1, line2: address2, city, state, zip, neighborhood },
    rating: parseFloat(metaText(meta.google_rating)) || 0,
    reviews: metaText(meta.google_rating_count),
    offerText: offer?.setting === "On" ? "Accept Offer" : "Request Offer",
    images,
    floorImage,
    video: { desktop: video && (!paidVideoOnly || (metaPlan !== "Free" && metaPlan !== "")) ? video : "", mobile: video && (!paidVideoOnly || claimed) ? video : "" },
    description: safeHtml(metaText(meta.add_location_description)),
    descriptionText: decode(metaText(meta.add_location_description).replace(/<[^>]*>/g, "")),
    map: {
      lat: parseFloat(metaText(meta.latitude_acf)) || null,
      lng: parseFloat(metaText(meta.longitude_acf)) || null,
      address: [address1, address2, city, state, zip, market].filter(Boolean).join(", "),
    },
    suiteTypes: termNames(doc, "Suite_types"),
    promos: termNames(doc, "Current-move-in-promos"),
    amenities: amenityTerms.map((term) => ({
      name: decode(term.name),
      icon: iconImage(icons.find((item) => item.termId === term.termId)?.meta?.amenities_icons)?.url ?? "",
    })),
    professionals: termNames(doc, "Professionals_encouraged"),
    brandName,
    brand: await brandOf(meta, site),
    profileCompletion: metaText(meta.profileCompletion),
    brandNearby: await cards(closest(brandDocs, meta, (d) => d), site, { brand: brandName, sffFromPlan: true }),
    // the theme sorts this list by the text "<distance>1"
    otherNearby: await cards(closest(otherDocs, meta, (d) => Number(`${d}1`)), site),
    recentlyViewed: await recentlyViewed(viewer, meta, site),
    articles: await articlesOf(meta, site),
    viewer: await viewerState(viewer, doc._id),
    shareUrl: `${(process.env.SITE_URL || "").replace(/\/$/, "")}${path(doc.slug)}`,
    claimUrl: `${site}/register-location/?loca=${Buffer.from(String(doc._id)).toString("base64")}`,
    wordpressUrl: `${site}/locations/${doc.slug}/`,
  };
}
