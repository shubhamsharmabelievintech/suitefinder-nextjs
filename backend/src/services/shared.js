import { existsSync } from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { connectMongoDB } from "../db/mongo.js";

// Helpers for reading the data copied from WordPress (see scripts/migrate/README.md).

export async function collection(name) {
  await connectMongoDB();
  return mongoose.connection.db.collection(name);
}

/** A repeated WordPress meta key is stored as an array; like get_post_meta(..., true) this takes the first value. */
export const first = (value) => (Array.isArray(value) ? value[0] : value);
export const metaText = (value) => String(first(value) ?? "").trim();

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };

/** WordPress stores some names with HTML entities ("Hair &amp; Nails"). */
export const decode = (value) =>
  String(value ?? "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? match;
    const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return point <= 0x10ffff ? String.fromCodePoint(point) : match;
  });

export async function settings(ids) {
  const docs = await (await collection("settings")).find({ _id: { $in: ids } }).toArray();
  return Object.fromEntries(docs.map((doc) => [doc._id, doc.value]));
}

/** Address of the WordPress site (page links and uploaded files still live there), without trailing slash. */
export async function siteUrl() {
  const { home } = await settings(["home"]);
  return String(home || "").replace(/\/$/, "");
}

/** Terms embedded in a document, in name order (as get_the_terms() returns them). */
export const termNames = (doc, taxonomy) =>
  (doc.terms?.[taxonomy] ?? []).map((term) => decode(term.name)).sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));

/** False only when MEDIA_DIR (the WordPress uploads folder) is set and the file is not in it. */
function fileAvailable(file) {
  const dir = process.env.MEDIA_DIR;
  return !dir || !file || /^https?:/i.test(file) || existsSync(path.join(/* turbopackIgnore: true */ dir, file));
}

/**
 * Resolves ACF image values (an attachment ID or a plain URL) to { url, alt }.
 * Returns a lookup function; unknown attachments give null, and with onlyAvailable also missing files.
 */
export async function imageResolver(values, site, { onlyAvailable = false } = {}) {
  const ids = [...new Set(values.map((value) => metaText(value)).filter((value) => /^\d+$/.test(value)).map(Number))];
  const docs = ids.length
    ? await (await collection("media"))
        .find({ _id: { $in: ids } }, { projection: { url: 1, "meta._wp_attached_file": 1, "meta._wp_attachment_image_alt": 1, "meta._wp_attachment_metadata": 1 } })
        .toArray()
    : [];
  const byId = new Map(docs.map((doc) => [doc._id, doc]));

  return (value, size) => {
    const text = metaText(value);
    if (!/^\d+$/.test(text)) return text ? { url: text, alt: "" } : null;
    const doc = byId.get(Number(text));
    if (!doc) return null;
    const file = metaText(doc.meta?._wp_attached_file);
    if (onlyAvailable && !fileAvailable(file)) return null;
    let url = file ? (/^https?:/i.test(file) ? file : `${site}/wp-content/uploads/${file}`) : doc.url;
    const resized = size && first(doc.meta?._wp_attachment_metadata)?.sizes?.[size]?.file;
    if (resized) url = url.replace(/[^/]+$/, resized);
    return { url, alt: decode(metaText(doc.meta?._wp_attachment_image_alt)) };
  };
}

/** HTML written by admins or location owners: only simple formatting tags and web links are let through. */
export const safeHtml = (value) =>
  String(value ?? "")
    .replace(/<(script|style)\b[\s\S]*?<\/(script|style)>/gi, "")
    .replace(/<[^>]*>?/g, (tag) => {
      if (/^<\/?(p|br|strong|em|b|i|u|ul|ol|li|h[2-6]|span)\s*\/?>$/i.test(tag) || /^<\/a>$/i.test(tag)) return tag;
      const bare = tag.match(/^<(p|strong|em|b|i|u|ul|ol|li|h[2-6]|span)\s[^<]*>$/i)?.[1];
      if (bare) return `<${bare}>`;
      const href = tag.match(/^<a\s[^>]*href="((?:https?:|mailto:|tel:|\/)[^"<>]*)"/i)?.[1];
      return href ? `<a href="${href}" rel="nofollow noopener">` : "";
    });

/** Banner images of a location (ACF repeater "banner_rep"). */
export const bannerValues = (meta) =>
  Array.from({ length: Number(first(meta?.banner_rep)) || 0 }, (_, i) => meta[`banner_rep_${i}_banner_image`]).filter((value) => metaText(value));

/** The theme shows a random sample picture when a location has no image (location_banner_static_img()). */
export function sampleImage(site) {
  const host = site === "https://www.suitefinder.net" ? "https://www.suitefinder.net" : "https://stagewp.suitefinder.net";
  return `${host}/wp-content/uploads/2023/11/${1 + Math.floor(Math.random() * 5)}.png`;
}
