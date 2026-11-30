import { collection, metaText, siteUrl } from "../shared.js";

// Which WordPress pages this application shows itself, and rewriting of links to them.

export const PAGE_KINDS = {
  default: "page",
  "contact-us.php": "contact",
  "page-templates-old-30sept/blog_template.php": "list:guides",
  "page-templates-old-30sept/reviews_template.php": "list:reviews",
  "page-templates-old-30sept/essentials_template.php": "list:essentials",
};
const NOT_REBUILT = new Set(["reset-password"]); // needs the login system of WordPress
const HOSTS = /^(www\.)?suitefinder\.net$|wpengine\.com$|^stag(e|ing)(wp)?\.suitefinder\.net$/i;

export const pageKind = (page) => (NOT_REBUILT.has(page.slug) ? undefined : PAGE_KINDS[metaText(page.meta?._wp_page_template) || "default"]);

async function ownSlugs() {
  const [pages, articles] = await Promise.all([
    (await collection("pages")).find({ status: "publish" }, { projection: { slug: 1, "meta._wp_page_template": 1 } }).toArray(),
    (await collection("articles")).find({ status: "publish" }, { projection: { slug: 1 } }).toArray(),
  ]);
  return new Set(["reset-password", "get-started", "register-location", ...[...pages.filter(pageKind), ...articles].map((doc) => doc.slug)]);
}

/**
 * Returns a function that turns a link to the WordPress site (local, live or staging address) into a link of this
 * application when the page exists here. Other links are returned unchanged.
 */
export async function localLinks() {
  const [site, slugs] = await Promise.all([siteUrl(), ownSlugs()]);
  return (href) => {
    let path;
    if (href.startsWith(`${site}/`) || href === site) path = href.slice(site.length);
    else {
      try {
        const url = new URL(href);
        if (!HOSTS.test(url.hostname)) return href;
        path = url.pathname + url.search + url.hash;
      } catch {
        return href;
      }
    }
    const [, pathname = "", rest = ""] = path.match(/^([^?#]*)(.*)$/) ?? [];
    const clean = pathname.replace(/^\/+|\/+$/g, "");
    if (clean === "" || clean === "salon-suites-for-rent") return `/${rest}`;
    const ours = /^(locations|brands|city)\/[^/]+$/.test(clean) || /^salon-suites-(and-chairs-)?for-rent-in-[^/]+$/.test(clean) || slugs.has(clean);
    return ours ? `/${clean}${rest}` : href;
  };
}
