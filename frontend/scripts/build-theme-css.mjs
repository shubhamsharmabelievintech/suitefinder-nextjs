// Builds the stylesheets of rebuilt pages from the WordPress theme, so they look exactly like the original:
// only the rules a page can use are kept, and each file is limited to the page's own wrapper element.
//
//   node scripts/build-theme-css.mjs     (needs the local WordPress site; run again if the theme CSS changes)
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const SITE = "http://localhost/suitefinder";
const THEME = "C:/xampp/htdocs/suitefinder/wp-content/themes/suitefinder";
const OUT = fileURLToPath(new URL("../public/theme/", import.meta.url));
const ASSETS = path.join(OUT, "location", "assets");
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130";
const MOBILE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148";
const LOCATION = "locations/phenix-salon-suites-cherry-hill-cherry-hill-nj-8002";
const ARTICLE_PART = "page-templates-old-30sept/single-loc-article-section.php";

async function fetched(url, agent) {
  const response = await fetch(url, { headers: { "User-Agent": agent } });
  if (!response.ok) throw new Error(`Local WordPress answered ${response.status}`);
  return response.text();
}
// the brand page cannot be opened in a browser locally (a CSV file is missing), so it is rendered on the command line
const rendered = (page) =>
  execFileSync(process.env.PHP_BIN || "C:/xampp/php/php.exe", [fileURLToPath(new URL("./render-wp-page.php", import.meta.url)), page], {
    encoding: "utf8",
    maxBuffer: 64e6,
    stdio: ["ignore", "pipe", "ignore"],
  });

// file: output; wrapper: class that limits the rules; start: where the page content begins in the HTML
const PAGES = [
  { file: "location/desktop.css", wrapper: "sf-loc-desktop", html: () => fetched(`${SITE}/${LOCATION}/`, DESKTOP), start: "inner_banner locationhead", templates: ["page-templates-old-30sept/single-loc-desktop-view-new.php", ARTICLE_PART] },
  { file: "location/mobile.css", wrapper: "sf-loc-mobile", html: () => fetched(`${SITE}/${LOCATION}/`, MOBILE), start: "cstm_breadcrumbs", templates: ["page-templates-old-30sept/single-loc-mobile-view.php", ARTICLE_PART] },
  { file: "brand/page.css", wrapper: "sf-brand", html: async () => rendered("brands/phenix-salon-suites"), start: "cstm_banner_wrp", templates: ["single-brands.php", "inc/ajax/load_post_by_ajax.php"] },
  { file: "page/page.css", wrapper: "sf-page", html: () => fetched(`${SITE}/privacy-policy/`, DESKTOP), start: "title-section", templates: ["page.php", "contact-us.php"] },
  { file: "contact/page.css", wrapper: "sf-contact", html: () => fetched(`${SITE}/contact-us/`, DESKTOP), start: "contact_us__banner", templates: ["contact-us.php"] },
  { file: "article/single.css", wrapper: "sf-article", html: () => fetched(`${SITE}/what-questions-should-i-ask-when-touring-salon-suites/`, DESKTOP), start: "single_articles__banner", templates: ["single.php"] },
  { file: "article/list.css", wrapper: "sf-articles", html: () => fetched(`${SITE}/suitefinder-guides/`, DESKTOP), start: "blog-post-sec", templates: ["page-templates-old-30sept/blog_template.php"] },
];

const SKIP_SHEETS = /font-awesome|sweetalert/; // the app loads Font Awesome itself
// classes added by scripts at run time
const RUNTIME = `slick-slider slick-list slick-track slick-slide slick-active slick-current slick-center slick-initialized slick-arrow slick-prev slick-next
 slick-disabled slick-dots slick-dotted slick-loading draggable sr-only active_social_toggle splide splide--fade splide--slide splide--ltr splide--draggable splide--nav is-initialized is-active is-visible is-prev is-next
 is-rendered splide__track splide__list splide__slide splide__arrows splide__arrow splide__arrow--prev splide__arrow--next owl-carousel owl-theme owl-loaded
 owl-drag owl-stage owl-stage-outer owl-item active center owl-nav owl-prev owl-next owl-dots owl-dot disabled modal modal-dialog modal-content modal-header
 modal-title modal-body close show fade in open modal-open modal-backdrop text-truncatee hidden sff--single-location single_nearby_sff open-share
 share_icons__row single_nearby_cards locdata list_image loc-content single_nearby_head_txt_wrp barnlink single_nearby_tour_now single_nearby_amenities_wrp
 single_nearby_miles_text ribbon-star clamp_text img-fluid single_articles__cta_search single_articles__cta_search_wrp single_articles__cta_ttl home_bnr_srch
 search_action location-search single-article-market wpcf7 wpcf7-form wpcf7-form-control wpcf7-form-control-wrap wpcf7-text wpcf7-email wpcf7-textarea wpcf7-submit
 wpcf7-response-output wpcf7-not-valid-tip brtags loctags mrkttags alignnone alignleft alignright aligncenter size-medium size-full size-large wp-caption wp-caption-text hentry entry-content entry-header entry-title`.split(/\s+/);
const TAGS = new Set("html body div span section a p h1 h2 h3 h4 h5 h6 ul ol li img svg path g defs clippath rect strong b em i br button input form label textarea select blockquote thead caption figcaption pre code dl dt dd address ol progress iframe small sup sub table tbody tr td th hr figure nav article header main".split(" "));

mkdirSync(ASSETS, { recursive: true });

function tokensOf(html, page) {
  const start = html.indexOf(page.start);
  if (start < 0) throw new Error(`${page.file}: "${page.start}" not found in the WordPress page`);
  const end = html.indexOf("<footer", start);
  const sources = [html.slice(start - 200, end > 0 ? end : undefined), ...page.templates.map((file) => readFileSync(`${THEME}/${file}`, "utf8"))];
  const tokens = new Set(RUNTIME);
  for (const source of sources) {
    for (const match of source.matchAll(/(?:class|id)\s*=\s*(["'])([\s\S]*?)\1/g)) {
      for (const token of match[2].split(/[^A-Za-z0-9_\-[\]:./()%#!]+/)) if (token) tokens.add(token);
    }
  }
  // classes that templates put in PHP strings
  for (const source of sources.slice(1)) for (const match of source.matchAll(/echo\s+'([a-zA-Z][\w -]+)'/g)) match[1].trim().split(/\s+/).forEach((t) => tokens.add(t));
  return tokens;
}

/** Splits a selector list at top-level commas. */
const split = (selector) => postcss.list.comma(selector);

function usable(selector, tokens) {
  const bare = selector.replace(/:not\([^()]*(\([^()]*\))?[^()]*\)/g, "").replace(/\[[^\]\\]*(?<!\\)\]/g, "");
  for (const match of bare.matchAll(/[.#]((?:\\.|[A-Za-z0-9_-])+)/g)) {
    if (!tokens.has(match[1].replace(/\\(.)/g, "$1"))) return false;
  }
  const tags = bare.replace(/::?[A-Za-z-]+(\([^()]*\))?/g, "").replace(/[.#](?:\\.|[A-Za-z0-9_-])+/g, "");
  return [...tags.matchAll(/(?:^|[\s>+~(])([A-Za-z][A-Za-z0-9-]*)/g)].every((m) => TAGS.has(m[1].toLowerCase()));
}

function scope(selector, root, bodyClasses) {
  const wrapper = `:where(.${root})`;
  let text = selector.trim();
  if (/^(:root|html|\*)$/.test(text)) return text === "*" ? `${wrapper}, ${wrapper} *` : wrapper;
  text = text.replace(/^(html|:root)\s+/, "");
  if (/^body(?![\w-])/.test(text)) return text.replace(/^body/, `div${wrapper}`);
  // rules that start with a class of <body> apply to the wrapper itself
  const lead = text.match(/^\.([\w-]+)/)?.[1];
  if (lead && bodyClasses.has(lead)) return `${wrapper}${text}`;
  return `${wrapper} ${text}`;
}

const assets = new Map();
function asset(url, from) {
  if (/^(data:|https?:|\/\/|#)/.test(url)) return url;
  const [clean] = url.split(/[?#]/);
  const file = path.resolve(path.dirname(from), clean);
  if (!existsSync(file)) return url;
  if (!assets.has(file)) {
    const name = `${assets.size}-${path.basename(file)}`.replace(/[^\w.-]+/g, "-");
    copyFileSync(file, path.join(ASSETS, name));
    assets.set(file, name);
  }
  return `/theme/location/assets/${assets.get(file)}`;
}

for (const page of PAGES) {
  const html = await page.html();
  const tokens = tokensOf(html, page);
  const bodyClasses = new Set((html.match(/<body[^>]*class="([^"]*)"/)?.[1] || "").split(/\s+/));
  bodyClasses.forEach((name) => tokens.add(name)); // the wrapper element carries these classes
  const sheets = [...html.matchAll(/<link[^>]*rel=['"]stylesheet['"][^>]*>|<style[^>]*>([\s\S]*?)<\/style>/g)];
  let out = "";
  for (const match of sheets) {
    let css = match[1];
    let from = `${THEME}/style.css`;
    if (css === undefined) {
      const href = match[0].match(/href=['"]([^'"?]+)/)?.[1];
      if (!href?.startsWith(`${SITE}/wp-content/themes/suitefinder/`) || SKIP_SHEETS.test(href)) continue;
      from = THEME + href.slice(`${SITE}/wp-content/themes/suitefinder`.length);
      css = readFileSync(from, "utf8");
    }
    const tree = postcss.parse(css.replace(/<!--|-->/g, ""), { from });
    tree.walkAtRules(/^(import|charset)$/i, (rule) => rule.remove());
    tree.walkRules((rule) => {
      if (/keyframes/i.test(rule.parent?.name || "")) return;
      const kept = split(rule.selector).filter((s) => usable(s, tokens));
      if (kept.length) rule.selector = kept.map((s) => scope(s, page.wrapper, bodyClasses)).join(",");
      else rule.remove();
    });
    tree.walkAtRules("font-face", (rule) => {
      if (/font-family:[^;]*(Outfit|DM Serif)/.test(rule.toString())) rule.remove();
    });
    tree.walkDecls((decl) => {
      decl.value = decl.value.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (_, q, url) => `url("${asset(url, from)}")`);
      // the app loads these two fonts itself (next/font)
      if (/font/i.test(decl.prop)) decl.value = decl.value.replace(/(['"]?)\bOutfit\b\1/g, "var(--font-outfit)").replace(/(['"])DM Serif Display\1/g, "var(--font-dm-serif)");
    });
    tree.walkAtRules((rule) => {
      if (/^(media|supports)$/i.test(rule.name) && !rule.nodes?.length) rule.remove();
    });
    out += `${tree.toString()}\n`;
  }
  const compact = out.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n\s*\n+/g, "\n");
  mkdirSync(path.dirname(path.join(OUT, page.file)), { recursive: true });
  writeFileSync(path.join(OUT, page.file), `/* Generated by scripts/build-theme-css.mjs from the WordPress theme. Do not edit. */\n${compact}`);
  console.log(page.file, Math.round(compact.length / 1024), "KB from", sheets.length, "style sources");
}
console.log("assets copied:", assets.size);
