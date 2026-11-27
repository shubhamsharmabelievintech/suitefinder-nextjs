import { dateFormatter } from "../home/home.js";
import { localLinks, pageKind } from "./links.js";
import { collection, decode, imageResolver, metaText, siteUrl } from "../shared.js";

// Pages and articles (page.php, single.php, the article list templates and contact-us.php), read from MongoDB.

const BLOCKS = "table|thead|tbody|tfoot|tr|td|th|caption|div|dl|dd|dt|ul|ol|li|pre|blockquote|address|h[1-6]|p|figure|figcaption|hr|section";

/** Line breaks to paragraphs, like WordPress' wpautop(). */
function paragraphs(html) {
  return html
    .replace(/\r\n?/g, "\n")
    .replace(new RegExp(`(<(${BLOCKS})(\\s[^>]*)?>)`, "gi"), "\n\n$1")
    .replace(new RegExp(`(</(${BLOCKS})>)`, "gi"), "$1\n\n")
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => (new RegExp(`^</?(${BLOCKS})\\b`, "i").test(chunk) ? chunk : `<p>${chunk.replace(/\n/g, "<br />")}</p>`))
    .join("\n");
}

/** Content written in the WordPress editor: scripts, event handlers and shortcodes are removed, own links localised. */
async function renderContent(raw) {
  const local = await localLinks();
  const safe = String(raw ?? "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|object|embed|form)\b[\s\S]*?<\/(script|style|object|embed|form)>/gi, "")
    .replace(/<\/?(script|style|object|embed|form|input|button|meta|link|base)\b[^>]*>/gi, "")
    .replace(/\[\/?[a-z][\w-]*(\s[^\]]*)?\]/gi, "")
    .replace(/\s(on\w+|srcdoc|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*(javascript|data|vbscript):[^"']*\2/gi, '$1="#"')
    .replace(/href="([^"]+)"/g, (_, href) => `href="${local(href)}"`);
  return paragraphs(safe);
}

/** get_the_excerpt(): the excerpt, otherwise the first 55 words. */
function excerptOf(doc) {
  const own = decode(doc.excerpt).trim();
  if (own) return own;
  const words = decode(String(doc.content).replace(/<!--[\s\S]*?-->|\[[^\]]*\]|<[^>]*>/g, " ")).split(/\s+/).filter(Boolean);
  return words.slice(0, 55).join(" ") + (words.length > 55 ? " […]" : "");
}

async function articleTerm(doc) {
  const term = [...(doc.terms?.["article-type"] ?? [])].sort((a, b) => a.name.localeCompare(b.name))[0];
  return term ? { name: decode(term.name), url: `/suitefinder-${term.slug}` } : null;
}

async function tagLinks(meta) {
  const ids = (value) => [value ?? []].flat().map(Number).filter(Boolean);
  const find = async (name, list) => (list.length ? (await collection(name)).find({ _id: { $in: list }, status: "publish" }, { projection: { title: 1, slug: 1 } }).toArray() : []);
  const brands = await find("brands", ids(meta.brand_tags));
  const locations = await find("locations", ids(meta.location_tags));
  const marketIds = ids(meta.market_tags);
  const markets = marketIds.length ? await (await collection("terms")).find({ taxonomy: "market", termId: { $in: marketIds } }).toArray() : [];
  const ordered = (list, docs, key) => list.map((id) => docs.find((doc) => doc[key] === id)).filter(Boolean);
  return {
    // the theme shows this block only when the article names brands
    shown: ids(meta.brand_tags).length > 0,
    list: [
      ...ordered(ids(meta.brand_tags), brands, "_id").map((doc) => ({ kind: "brtags", name: decode(doc.title), url: `/brands/${doc.slug}` })),
      ...ordered(ids(meta.location_tags), locations, "_id").map((doc) => ({ kind: "loctags", name: decode(doc.title), url: `/locations/${doc.slug}` })),
      ...ordered(marketIds, markets, "termId").map((term) => ({ kind: "mrkttags", name: decode(term.name), url: `/${term.slug}` })),
    ],
  };
}

async function article(doc) {
  const meta = doc.meta ?? {};
  const image = await imageResolver([meta._thumbnail_id], await siteUrl(), { onlyAvailable: true });
  const formatDate = await dateFormatter();
  return {
    kind: "article",
    slug: doc.slug,
    title: decode(doc.title),
    subtitle: decode(metaText(meta.subtitle)),
    date: formatDate(doc.createdAt),
    image: image(meta._thumbnail_id)?.url ?? "",
    category: await articleTerm(doc),
    html: await renderContent(doc.content),
    tags: await tagLinks(meta),
    excerpt: excerptOf(doc),
  };
}

/** "SuiteFinder Guides" and the other article lists. */
async function articleList(page, type, number) {
  const meta = page.meta ?? {};
  // ACF flexible content "page_fields": one block for the banner, one for the number of posts
  const layouts = [meta.page_fields ?? []].flat();
  const field = (layout, name) => (layouts.includes(layout) ? meta[`page_fields_${layouts.indexOf(layout)}_${name}`] : undefined);
  const perPage = Number(metaText(field("show_posts", "show_post_number"))) || 3;

  const articles = await collection("articles");
  const query = { status: "publish", "terms.article-type.slug": type };
  const total = await articles.countDocuments(query);
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (number > pages) return null;
  const docs = await articles
    .find(query)
    .sort({ createdAt: -1, _id: -1 })
    .skip((number - 1) * perPage)
    .limit(perPage)
    .toArray();
  const bannerValue = field("banner_section", "banner_image");
  const image = await imageResolver([bannerValue, ...docs.map((doc) => doc.meta?._thumbnail_id)], await siteUrl(), { onlyAvailable: true });
  const formatDate = await dateFormatter();
  return {
    kind: "list",
    slug: page.slug,
    title: decode(page.title),
    banner: { text: decode(metaText(field("banner_section", "banner_text"))), image: image(bannerValue)?.url ?? "" },
    page: number,
    pages,
    articles: docs.map((doc) => ({
      id: doc._id,
      title: decode(doc.title),
      url: `/${doc.slug}`,
      date: formatDate(doc.createdAt),
      image: image(doc.meta?._thumbnail_id)?.url ?? "",
      excerpt: excerptOf(doc),
    })),
  };
}

/** The page or article behind a root address; null when there is none. */
export async function readContent(slug, number = 1) {
  if (!/^[a-z0-9%_-]{1,200}$/i.test(slug)) return null;
  const page = await (await collection("pages")).findOne({ slug, status: "publish", parentId: 0 });
  if (page) {
    const kind = pageKind(page);
    if (!kind) return null;
    const base = { slug: page.slug, title: decode(page.title), seoDescription: decode(metaText(page.meta?._yoast_wpseo_metadesc)) };
    if (kind.startsWith("list:")) {
      const list = await articleList(page, kind.slice(5), number);
      return list && { ...base, ...list };
    }
    if (number > 1) return null;
    // the contact form shortcode of "Support form" is replaced by this application's form
    const hasForm = kind === "contact" || /\[contact-form-7/.test(page.content);
    return { ...base, kind, html: await renderContent(page.content), hasForm };
  }
  if (number > 1) return null;
  const doc = await (await collection("articles")).findOne({ slug, status: "publish" });
  return doc ? { ...(await article(doc)), seoDescription: decode(metaText(doc.meta?._yoast_wpseo_metadesc)) } : null;
}
