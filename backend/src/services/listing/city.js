import { dateFormatter } from "../home/home.js";
import { collection, decode, metaText, siteUrl } from "../shared.js";

// City pages: "salon-suites-and-chairs-for-rent-in-<city-state>" (listing layout) and /city/<slug> (plain list).

const PER_PAGE = 10; // WordPress default for archive pages

/** A city-state term with the market it belongs to; null when it does not exist. */
export async function readCityState(slug) {
  const terms = await collection("terms");
  const term = await terms.findOne({ taxonomy: "city-state", slug });
  if (!term) return null;
  const parent = metaText(term.meta?.parent_market);
  let market = parent && (await terms.findOne({ taxonomy: "market", name: { $in: [parent, parent.replace(/&/g, "&amp;")] } }));
  if (!market) {
    // some cities name a market that does not exist ("Atlanta , GA"): use the market most of its locations are in
    const [top] = await (await collection("locations"))
      .aggregate([
        { $match: { status: "publish", "terms.city-state.termId": term.termId } },
        { $unwind: "$terms.market" },
        { $group: { _id: "$terms.market.termId", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 1 },
      ])
      .toArray();
    market = top && (await terms.findOne({ taxonomy: "market", termId: top._id }));
  }
  if (!market) return null;
  return {
    slug: term.slug,
    name: decode(term.name),
    seoTitle: decode(metaText(term.meta?.title)),
    zip: metaText(term.meta?.zip),
    market: { id: market.termId, name: decode(market.name), slug: market.slug },
  };
}

/** The /city/<slug> archive: its locations, newest first, ten per page. */
export async function readCity(slug, page) {
  const term = await (await collection("terms")).findOne({ taxonomy: "city", slug });
  if (!term) return null;
  const locations = await collection("locations");
  const query = { status: "publish", "terms.city.termId": term.termId };
  const [docs, total] = await Promise.all([
    locations
      .find(query, { projection: { title: 1, slug: 1, createdAt: 1, authorId: 1 } })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PER_PAGE)
      .limit(PER_PAGE)
      .toArray(),
    locations.countDocuments(query),
  ]);
  if (!docs.length) return null;
  // only the public author name is read
  const authors = await (await collection("users"))
    .find({ _id: { $in: docs.map((doc) => doc.authorId) } }, { projection: { displayName: 1, slug: 1 } })
    .toArray();
  const formatDate = await dateFormatter();
  const site = await siteUrl();

  return {
    name: decode(term.name),
    slug: term.slug,
    hasOlder: page * PER_PAGE < total,
    hasNewer: page > 1,
    locations: docs.map((doc) => {
      const author = authors.find((user) => user._id === doc.authorId);
      return {
        id: doc._id,
        name: decode(doc.title),
        url: `/locations/${doc.slug}`,
        date: formatDate(doc.createdAt),
        author: author ? { name: decode(author.displayName), url: `${site}/author/${author.slug}/` } : null,
      };
    }),
  };
}
