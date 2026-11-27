import { isIP } from "node:net";
import { localLinks } from "../content/links.js";
import { bannerValues, collection, decode, first, imageResolver, metaText, safeHtml, sampleImage, settings, siteUrl, termNames } from "../shared.js";

// Same data and shape as the suitefinder/v1 WordPress routes (theme file inc/headless-api.php), read from MongoDB.

const DEFAULT_FRONT_PAGE = 15827;
const NEARBY_EXCLUDED = [26124, 26122, 26118, 26117, 24940, 24759, 25279, 25281]; // same list as getnearBySaloon()

async function frontPage() {
  const { page_on_front: id } = await settings(["page_on_front"]);
  const page = await (await collection("pages")).findOne({ _id: Number(id) || DEFAULT_FRONT_PAGE }, { projection: { meta: 1 } });
  return page?.meta ?? {};
}

/** Path of a WordPress page, including its parent pages. */
async function pagePath(page) {
  const pages = await collection("pages");
  const parts = [page.slug];
  let parent = page.parentId;
  for (let depth = 0; parent && depth < 10; depth++) {
    const doc = await pages.findOne({ _id: parent }, { projection: { slug: 1, parentId: 1 } });
    if (!doc) break;
    parts.unshift(doc.slug);
    parent = doc.parentId;
  }
  return parts.join("/");
}

async function menu(termId, site, frontId, local) {
  const items = await (await collection("menuItems"))
    .find({ "terms.nav_menu.termId": termId, status: "publish" })
    .sort({ menuOrder: 1, _id: 1 })
    .toArray();
  const pages = await collection("pages");

  const resolved = await Promise.all(
    items.map(async (item) => {
      const meta = item.meta ?? {};
      const type = metaText(meta._menu_item_type);
      const objectId = Number(metaText(meta._menu_item_object_id));
      let title = item.title;
      let url = metaText(meta._menu_item_url);

      if (type === "post_type") {
        const page = await pages.findOne({ _id: objectId }, { projection: { title: 1, slug: 1, parentId: 1, status: 1 } });
        if (!page || page.status !== "publish") return null; // only links to published pages
        title = title || page.title;
        url = objectId === frontId ? `${site}/` : `${site}/${await pagePath(page)}/`;
      } else if (type !== "custom") {
        return null;
      }
      return { id: item._id, parent: Number(metaText(meta._menu_item_menu_item_parent)) || 0, title: decode(title), url: local(url) };
    }),
  );
  return resolved.filter(Boolean);
}

export async function readLayout() {
  const options = await settings([
    "theme_mods_suitefinder",
    "page_on_front",
    "options_footer_section_footer_social_link_heading",
    "options_footer_section_footer_short_description",
    "options_social_media_links_instagram",
    "options_social_media_links_facebook_link",
  ]);
  const locations = options.theme_mods_suitefinder?.nav_menu_locations;
  if (!locations) throw new Error("Menu settings are missing in MongoDB. Run: npm run migrate");
  const site = await siteUrl();
  const frontId = Number(options.page_on_front) || DEFAULT_FRONT_PAGE;
  const front = await frontPage();
  const local = await localLinks();

  return {
    headerMenu: await menu(Number(locations.header_menu), site, frontId, local),
    footerMenu: await menu(Number(locations.footer_main_menu), site, frontId, local),
    footer: {
      socialHeading: decode(options.options_footer_section_footer_social_link_heading),
      shortDescription: safeHtml(options.options_footer_section_footer_short_description),
      instagram: options.options_social_media_links_instagram || "",
      facebook: options.options_social_media_links_facebook_link || "",
    },
    alt: {
      logo: decode(metaText(front.logo_alt_tag)),
      userIcon: decode(metaText(front.user_icon_alt_tag)),
      hamburger: decode(metaText(front.hamburger_icon__alt_tag)),
    },
  };
}

/** "October 1, 2022" in the WordPress time zone. */
export async function dateFormatter() {
  const { timezone_string: zone, gmt_offset: offset } = await settings(["timezone_string", "gmt_offset"]);
  const format = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: zone || "UTC" });
  const shift = zone ? 0 : (Number(offset) || 0) * 3600000;
  return (date) => (date ? format.format(new Date(date.getTime() + shift)) : "");
}

async function articles(front, site) {
  const ids = [front.recent_articles ?? []].flat().map(Number);
  const links = [front.url_for_article_first, front.url_for_article_second, front.url_for_article_third].map(metaText);
  const terms = await (await collection("terms")).find({ taxonomy: "article-type" }).toArray();
  const posts = await collection("articles");
  const formatDate = await dateFormatter();
  const local = await localLinks();

  const blocks = ids.map((id) => terms.find((term) => term.termId === id)).filter(Boolean);
  return Promise.all(
    blocks.map(async (term, index) => {
      // a term also includes the articles of its child terms
      const family = [term.termId, ...terms.filter((child) => child.parentTermId === term.termId).map((child) => child.termId)];
      const docs = await posts
        .find({ status: "publish", "terms.article-type.termId": { $in: family } }, { projection: { title: 1, slug: 1, createdAt: 1, "meta._thumbnail_id": 1 } })
        .sort({ createdAt: -1, _id: -1 })
        .limit(3)
        .toArray();
      const image = await imageResolver(docs.map((doc) => doc.meta?._thumbnail_id), site);
      return {
        id: term.termId,
        name: decode(term.name),
        viewAllUrl: links[index] ? local(links[index]) : "",
        posts: docs.map((doc) => {
          const thumb = image(doc.meta?._thumbnail_id, "medium");
          return {
            id: doc._id,
            title: decode(doc.title),
            url: `/${doc.slug}`,
            date: formatDate(doc.createdAt),
            image: thumb?.url ?? "",
            imageAlt: thumb?.alt ?? "",
          };
        }),
      };
    }),
  );
}

async function termOptions(taxonomy) {
  const docs = await (await collection("terms")).find({ taxonomy }).toArray();
  return docs
    .map((term) => ({ id: term.termId, slug: term.slug, name: decode(term.name) }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

export async function readHome() {
  const [site, front] = await Promise.all([siteUrl(), frontPage()]);
  const [blocks, spaceTerms, specialties] = await Promise.all([articles(front, site), termOptions("location_salon_space"), termOptions("specility_location")]);
  return { articles: blocks, spaceTerms, specialties };
}

export async function readNearby(slug) {
  const docs = await (await collection("locations"))
    .aggregate([
      { $match: { status: "publish", "terms.market.slug": slug, _id: { $nin: NEARBY_EXCLUDED }, "meta.serachQuery": { $exists: true } } },
      { $addFields: { order: { $convert: { input: "$meta.serachQuery", to: "double", onError: 0, onNull: 0 } } } },
      { $sort: { order: -1, _id: -1 } },
      { $limit: 4 },
    ])
    .toArray();
  const site = await siteUrl();
  const image = await imageResolver(docs.flatMap((doc) => bannerValues(doc.meta)), site, { onlyAvailable: true });

  return {
    locations: docs.map((doc) => {
      const banner = bannerValues(doc.meta).map((value) => image(value)).find(Boolean);
      return {
        id: doc._id,
        title: decode(doc.title),
        url: `/locations/${doc.slug}`,
        city: termNames(doc, "city").join(", "),
        state: termNames(doc, "state").join(", "),
        neighborhood: decode(metaText(doc.meta?.neighborhood_acf)),
        image: banner?.url ?? sampleImage(site),
        imageAlt: banner?.alt ?? "",
      };
    }),
  };
}

/** Same as the location_Ip AJAX action: market and ZIP for the visitor's IP, Philadelphia when unknown. */
export async function readVisitorLocation(ip) {
  let zip = "";
  const address = String(ip || "").replace(/^::ffff:/, "");
  if (isIP(address) && address !== "::1" && !address.startsWith("127.")) {
    try {
      const response = await fetch(`http://ip-api.com/json/${address}`, { signal: AbortSignal.timeout(3000), cache: "no-store" });
      zip = String((await response.json()).zip || "");
    } catch {
      zip = ""; // lookup service unavailable: use the default market
    }
  }
  if (zip) {
    const [record] = await (await collection("marketRecord")).find({ zip_selected: zip }).sort({ rank: -1 }).limit(1).toArray();
    const market = record && (await (await collection("terms")).findOne({ taxonomy: "market", name: record.market_selected }));
    if (market) return { geocsv: record.market_selected, defaultZip: record.zip_selected, market_slug_from_cms: market.slug };
  }
  return { geocsv: "Philadelphia", defaultZip: "19102", market_slug_from_cms: "salon-suites-for-rent-in-philadelphia" };
}

/** Every market / ZIP record, used by the search box. */
export async function readMarketRecords() {
  const records = await (await collection("marketRecord"))
    .find({}, { projection: { _id: 0, query_terms: 1, results: 1, zip_selected: 1, market_selected: 1, rank: 1 } })
    .sort({ _id: 1 })
    .toArray();
  return { market_record: records };
}
