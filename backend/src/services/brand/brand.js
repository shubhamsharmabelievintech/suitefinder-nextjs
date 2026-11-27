import { withScheme } from "../location/location-page.js";
import { bannerValues, collection, decode, imageResolver, metaText, safeHtml, sampleImage, siteUrl, termNames } from "../shared.js";

// Data of the brand page, following single-brands.php and locposts_by_custom_ajax().

const DEFAULT_LOGO = "/theme/brand/default_logo.png";

const social = (value, base) => (value ? (value.includes(base) ? value : base + value) : "");

export async function readBrandPage(slug) {
  if (!/^[a-z0-9%_-]{1,200}$/i.test(slug)) return null;
  const doc = await (await collection("brands")).findOne({ slug, status: "publish" });
  if (!doc) return null;
  const meta = doc.meta ?? {};
  const site = await siteUrl();
  const image = await imageResolver([meta.logo_upload, meta.header_main_img, meta.about_brand_image], site, { onlyAvailable: true });
  const drive = metaText(meta.brand_logo_url).split("/d/")[1]?.split("/")[0];
  const facebook = metaText(meta.social_facebook);
  const instagram = metaText(meta.social_instagram);

  return {
    id: doc._id,
    slug: doc.slug,
    name: decode(doc.title),
    seoDescription: decode(metaText(meta._yoast_wpseo_metadesc)),
    logo: image(meta.logo_upload)?.url ?? (drive ? `https://drive.google.com/uc?export=view&id=${drive}` : DEFAULT_LOGO),
    intro: safeHtml(metaText(meta.header_paragraph)),
    socials: [
      ["fa-brands fa-facebook", "Facebook", facebook ? withScheme(facebook, "https://www.facebook.com/") : ""],
      ["fa-brands fa-instagram", "Instagram", instagram ? withScheme(instagram, "https://www.instagram.com/") : ""],
      ["fa-brands fa-twitter", "Twitter", social(metaText(meta.social_twitter), "https://twitter.com/")],
      ["fa-brands fa-linkedin", "LinkedIn", social(metaText(meta.social_linkedin), "https://linkedin.com/")],
      ["fa-brands fa-tiktok", "TikTok", social(metaText(meta.social_tiktok), "https://tiktok.com/")],
    ]
      .filter(([, , url]) => /^https?:\/\//i.test(url))
      .map(([icon, label, url]) => ({ icon, label, url })),
    claimUrl: metaText(meta.subscription_name) ? "" : `${site}/register-brand?brand=${Buffer.from(String(doc._id)).toString("base64")}`,
    website: /^https?:\/\//i.test(metaText(meta.website_url)) ? metaText(meta.website_url) : "",
    headerImage: image(meta.header_main_img)?.url ?? sampleImage(site),
    aboutImage: image(meta.about_brand_image)?.url ?? sampleImage(site),
    aboutTitle: decode(metaText(meta.second_row_header)),
    aboutText: safeHtml(metaText(meta.second_row_paragraph)),
  };
}

/** Locations of the brand in one market (newest first), for the map and the slider. */
export async function readBrandLocations(slug, marketName) {
  const brand = await (await collection("brands")).findOne({ slug, status: "publish" }, { projection: { title: 1 } });
  if (!brand) return null;
  const term = await (await collection("terms")).findOne({ taxonomy: "market", name: { $in: [marketName, marketName.replace(/&/g, "&amp;")] } });
  if (!term) return { locations: [] };

  const docs = await (await collection("locations"))
    .find({ status: "publish", "terms.market.termId": term.termId, "meta.brand_name_acf": decode(brand.title) }, { collation: { locale: "en", strength: 2 } })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();
  const site = await siteUrl();
  const image = await imageResolver(docs.flatMap((doc) => [...bannerValues(doc.meta), doc.meta.main_image_acf]), site, { onlyAvailable: true });
  const planIds = docs.map((doc) => Number(metaText(doc.meta.subscription_id))).filter(Boolean);
  const plans = await (await collection("plans")).find({ _id: { $in: planIds } }, { projection: { "meta.subscription_name": 1 } }).toArray();

  return {
    locations: docs.map((doc) => {
      const meta = doc.meta;
      const main = image(meta.main_image_acf)?.url;
      const picture = main && main !== "null" ? (bannerValues(meta).map((value) => image(value)?.url).find(Boolean) ?? main) : "";
      const plan = plans.find((item) => item._id === Number(metaText(meta.subscription_id)));
      const status = Number(metaText(meta.subscription_status));
      return {
        id: doc._id,
        name: decode(doc.title),
        url: `/locations/${doc.slug}`,
        brand: decode(metaText(meta.brand_name_acf)),
        image: picture || sampleImage(site),
        sample: !picture,
        sff: metaText(plan?.meta?.subscription_name) === "sff",
        tourNow: (status === 2 || status === 3) && metaText(meta.tour_action) === "On",
        suiteTypes: metaText(meta.suite_types) ? metaText(meta.suite_types).split(",") : [],
        amenities: termNames(doc, "Features_amenities"),
        address: [metaText(meta.address1_acf), metaText(meta.city), metaText(meta.state)].map(decode).filter(Boolean).join(", "),
        lat: parseFloat(metaText(meta.latitude_acf)) || null,
        lng: parseFloat(metaText(meta.longitude_acf)) || null,
      };
    }),
  };
}
