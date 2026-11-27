import { bannerValues, collection, decode, imageResolver, metaText, sampleImage, siteUrl, termNames } from "../shared.js";

// Listing page data from MongoDB. Same selection as load_mlp_location() in the theme. Only the fields the listing
// shows are returned; owner e-mail addresses and user IDs never leave the database.

const FIELDS = [
  "serachQuery", "searchQuery", "subscription_name", "brand_name_acf", "google_rating", "google_rating_count", "distance",
  "floor_plan_image", "neighborhood_acf", "city_state", "latitude_acf", "longitude_acf", "banner_rep",
];

const number = (value) => {
  const parsed = parseFloat(metaText(value));
  return Number.isFinite(parsed) ? parsed : null;
};

export async function readMarket(slug) {
  const term = await (await collection("terms")).findOne({ taxonomy: "market", slug });
  return term ? { id: term.termId, name: decode(term.name), slug: term.slug } : null;
}

export async function readMarketLocations(termId) {
  const docs = await (await collection("locations"))
    .aggregate([
      {
        $match: {
          status: "publish",
          "terms.market.termId": termId,
          "meta.hide_status": { $exists: false },
          "meta.permanently_closed": { $not: /^yes$/i },
        },
      },
      // banner_rep has one key per image (banner_rep_0_banner_image, ...), so the meta keys are filtered by name
      {
        $project: {
          title: 1,
          slug: 1,
          terms: 1,
          meta: {
            $arrayToObject: {
              $filter: {
                input: { $objectToArray: "$meta" },
                cond: { $or: [{ $in: ["$$this.k", FIELDS] }, { $regexMatch: { input: "$$this.k", regex: "^banner_rep_[0-9]+_banner_image$" } }] },
              },
            },
          },
        },
      },
      { $addFields: { order: { $convert: { input: "$meta.searchQuery", to: "double", onError: 0, onNull: 0 } } } },
      { $sort: { order: -1, _id: 1 } },
    ])
    .toArray();

  const site = await siteUrl();
  const image = await imageResolver(docs.flatMap((doc) => [...bannerValues(doc.meta), doc.meta.floor_plan_image]), site, { onlyAvailable: true });

  // "Cherry Hill NJ": names that have a city-state page
  const names = [...new Set(docs.map((doc) => metaText(doc.meta.city_state)).filter(Boolean))];
  const pages = await (await collection("terms")).find({ taxonomy: "city-state", name: { $in: names } }, { projection: { name: 1, slug: 1 } }).toArray();
  const cityPage = new Map(pages.map((term) => [term.name, term.slug]));

  return docs.map((doc) => {
    const meta = doc.meta;
    const banners = bannerValues(meta).map((value) => image(value)).filter(Boolean);
    const imageCount = banners.length + (image(meta.floor_plan_image) ? 1 : 0);
    return {
      id: doc._id,
      name: decode(doc.title),
      url: `/locations/${doc.slug}`,
      plan: metaText(meta.subscription_name),
      brand: decode(metaText(meta.brand_name_acf)),
      rating: number(meta.google_rating),
      reviews: number(meta.google_rating_count) ?? 0,
      distance: number(meta.distance),
      suiteTypes: [...termNames(doc, "Suite_types"), ...termNames(doc, "location-status")],
      // like the theme: a location with only a floor plan has no cover picture
      image: banners[0]?.url ?? (imageCount ? "" : sampleImage(site)),
      imageCount: imageCount || 1,
      address: decode(metaText(meta.neighborhood_acf)),
      city: termNames(doc, "city")[0] ?? "",
      cityState: cityPage.has(metaText(meta.city_state)) ? decode(metaText(meta.city_state)) : "",
      citySlug: cityPage.get(metaText(meta.city_state)) ?? "",
      cityPages: (doc.terms?.["city-state"] ?? []).map((term) => term.slug),
      state: termNames(doc, "state")[0] ?? "",
      lat: number(meta.latitude_acf),
      lng: number(meta.longitude_acf),
    };
  });
}
