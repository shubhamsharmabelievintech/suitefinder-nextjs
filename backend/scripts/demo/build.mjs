// Makes a small database for the demo site from the local copy of the data.
//
//   npm run demo:build          (needs local MongoDB)
//
// Reads "suitefinder" (never changes it) and rebuilds "suitefinder_demo" on this computer:
//  - a few locations with the brands, cities, articles and pictures that belong to them
//  - made-up demo accounts; no real users, messages, payments or contact details
//  - pictures are loaded from the staging website, links to the WordPress site become links of this application
// The demo login is written to .env.demo-site-login (not in Git).
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { createApp } from "../../src/app.js";
import { disconnectMongoDB } from "../../src/db/mongo.js";
import { hashPassword } from "../../src/services/auth/password.js";
import { cleaner, LOCAL_URI } from "./clean.mjs";

const SOURCE = "suitefinder";
const TARGET = "suitefinder_demo";
const LOGIN_FILE = fileURLToPath(new URL("../../../.env.demo-site-login", import.meta.url));
const MARKETS = [
  ["salon-suites-for-rent-in-philadelphia", 12], // shown to visitors whose city is unknown
  [null, 6],
  [null, 6],
];
const GEO = ["market", "city", "city-state", "state"];
const ARTICLE_LISTS = ["guides", "reviews", "essentials"];
const IDS = { professional: 900001, owner: 900002 };
// trial records in the local data, which a visitor of the demo should not see
const TRIAL = /\b(test\d*|testing|demo|dummy|sample|coupon|multi[- ]?locations?|believintech\d*|abhinav|new location)\b|^(location|brand)([ -]*name)?[ -]*\d+/i;
const isTrial = (doc) => [doc.title, doc.slug?.replace(/-/g, " "), [doc.meta?.brand_name_acf].flat()[0]].some((value) => TRIAL.test(String(value ?? "")));

const uri = process.env.MONGODB_URI || `${LOCAL_URI}/${SOURCE}`;
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(uri)) throw new Error("Refusing: the demo data is built from and into a local MongoDB only.");

// an own client: disconnecting the application below must not close it
const client = await new mongoose.mongo.MongoClient(LOCAL_URI, { serverSelectionTimeoutMS: 5000 }).connect();
const source = client.db(SOURCE);
const target = client.db(TARGET);
const read = (name, filter = {}, options = {}) => source.collection(name).find(filter, options).toArray();
const text = (value) => String([value].flat()[0] ?? "").trim();

const front = Number((await source.collection("settings").findOne({ _id: "page_on_front" }))?.value) || 15827;

// ---- locations ----
const visible = {
  status: "publish",
  "meta.hide_status": { $exists: false },
  "meta.permanently_closed": { $not: /^yes$/i },
  "meta.latitude_acf": { $nin: [null, ""] },
};
const biggest = await source
  .collection("locations")
  .aggregate([
    { $match: { ...visible, "meta.subscription_name": { $in: ["sff", "smm"] } } },
    { $unwind: "$terms.market" },
    { $group: { _id: "$terms.market.slug", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: 5 },
  ])
  .toArray();
const used = new Set(MARKETS.map(([slug]) => slug).filter(Boolean));
const markets = MARKETS.map(([slug, size]) => {
  if (slug) return [slug, size];
  const next = biggest.find((item) => !used.has(item._id));
  if (next) used.add(next._id);
  return [next?._id, size];
}).filter(([slug]) => slug);

const locations = new Map();
for (const [slug, size] of markets) {
  const inMarket = { ...visible, "terms.market.slug": slug, "meta.banner_rep": { $nin: [null, "", "0"] } };
  const order = { "meta.serachQuery": -1, _id: -1 };
  // some local records name a market far away from where they are: keep those near the middle of the market
  const places = await read("locations", { ...visible, "terms.market.slug": slug }, { projection: { "meta.latitude_acf": 1, "meta.longitude_acf": 1 } });
  const middle = ["latitude_acf", "longitude_acf"].map((key) => places.map((doc) => parseFloat(text(doc.meta[key]))).filter(Number.isFinite).sort((a, b) => a - b)[Math.floor(places.length / 2)]);
  const usable = (doc) => !isTrial(doc) && Math.abs(parseFloat(text(doc.meta.latitude_acf)) - middle[0]) < 1 && Math.abs(parseFloat(text(doc.meta.longitude_acf)) - middle[1]) < 1.3;
  const picked = [];
  for (const [plan, count] of [["sff", 3], ["smm", 3], [{ $in: [null, ""] }, size]]) {
    picked.push(...(await read("locations", { ...inMarket, "meta.subscription_name": plan }, { sort: order, limit: count * 100 })).filter(usable).slice(0, count));
  }
  // fill up when a market has too few of these, first with others that have pictures
  for (const filter of [inMarket, { ...visible, "terms.market.slug": slug, "meta.main_image_acf": { $nin: [null, "", "null"] } }]) {
    picked.push(...(await read("locations", filter, { sort: order, limit: size * 100 })).filter(usable));
  }
  picked.push(...(await read("locations", { ...visible, "terms.market.slug": slug }, { sort: order, limit: size * 100 })).filter(usable));
  let added = 0;
  for (const doc of picked) {
    if (added >= size) break;
    if (!locations.has(doc._id)) {
      // the stored "miles away" is left over from some earlier search: use the distance from the middle of the market
      const [north, east] = [parseFloat(text(doc.meta.latitude_acf)) - middle[0], (parseFloat(text(doc.meta.longitude_acf)) - middle[1]) * Math.cos((middle[0] * Math.PI) / 180)];
      doc.meta.distance = (Math.hypot(north, east) * 69).toFixed(1);
      locations.set(doc._id, doc);
      added++;
    }
  }
}
const chosen = [...locations.values()];

// ---- brands of those locations ----
const brandIds = [...new Set(chosen.map((doc) => text(doc.meta.brand_id)).filter(Boolean))];
const brandNames = [...new Set(chosen.map((doc) => text(doc.meta.brand_name_acf)).filter(Boolean))];
const brands = (await read("brands", { status: "publish", $or: [{ "meta.brand_id": { $in: brandIds } }, { title: { $in: brandNames } }] })).filter((doc) => !isTrial(doc)).slice(0, 20);

// ---- pages and articles ----
const pages = await read("pages", { status: "publish", password: { $in: [null, ""] } });
const frontMeta = pages.find((page) => page._id === front)?.meta ?? {};
const articles = new Map();
const addArticles = async (filter, limit) => {
  for (const doc of (await read("articles", { status: "publish", ...filter }, { sort: { createdAt: -1, _id: -1 }, limit: limit * 5 })).filter((item) => !isTrial(item)).slice(0, limit)) articles.set(doc._id, doc);
};
const articleTerms = await read("terms", { taxonomy: "article-type" });
for (const id of [frontMeta.recent_articles ?? []].flat().map(Number)) {
  const family = [id, ...articleTerms.filter((term) => term.parentTermId === id).map((term) => term.termId)];
  await addArticles({ "terms.article-type.termId": { $in: family } }, 3);
}
for (const type of ARTICLE_LISTS) await addArticles({ "terms.article-type.slug": type }, 7);
const featured = chosen.flatMap((doc) => Object.values(doc.meta.activeArticle ?? {}).map((entry) => Number(entry?.post_ID))).filter(Boolean);
await addArticles({ _id: { $in: featured } }, 20);
const otherContent = await read("otherContent", { _id: { $in: featured }, status: "publish" });

// ---- terms: all except places, and of the places only those that are used ----
const placeIds = new Set(chosen.flatMap((doc) => GEO.flatMap((taxonomy) => (doc.terms?.[taxonomy] ?? []).map((term) => term.termId))));
const terms = [
  ...(await read("terms", { taxonomy: { $nin: GEO } })),
  ...(await read("terms", { taxonomy: { $in: GEO }, termId: { $in: [...placeIds] } })),
];
const marketNames = terms.filter((term) => term.taxonomy === "market" && markets.some(([slug]) => slug === term.slug)).map((term) => term.name);
const marketRecord = await read("marketRecord", { market_selected: { $in: marketNames } }, { sort: { rank: -1, _id: 1 }, limit: 150 });

const menuItems = await read("menuItems");
const plans = await read("plans", { status: "publish" });

// ---- pictures named by anything above ----
const mediaIds = new Set();
for (const doc of [...chosen, ...brands, ...pages, ...articles.values(), ...otherContent, ...terms]) {
  for (const [key, value] of Object.entries(doc.meta ?? {})) {
    if (!/image|banner|logo|thumbnail|icon|photo|img/i.test(key)) continue;
    for (const item of [value].flat()) if (/^\d+$/.test(String(item))) mediaIds.add(Number(item));
  }
}
const media = await read("media", { _id: { $in: [...mediaIds] } });

// ---- settings: only what the pages read; the options table also holds keys of other services ----
const settingIds = /^(timezone_string|gmt_offset|page_on_front|theme_mods_suitefinder|options_youtube_video_paid_on|options_footer_section_.*|options_social_media_links_.*|options_(follower_mail_content_for|location_operator_mail|tour_now|unclaimed_locations_mail).*)$/;
const settings = (await read("settings", { _id: settingIds })).map((doc) =>
  doc._id === "theme_mods_suitefinder" ? { _id: doc._id, value: { nav_menu_locations: doc.value?.nav_menu_locations } } : doc,
);
settings.push({ _id: "home", value: "" }); // links become links of the demo site

// ---- demo accounts ----
const readLogin = () => (existsSync(LOGIN_FILE) ? Object.fromEntries(readFileSync(LOGIN_FILE, "utf8").split(/\r?\n/).filter((line) => line.includes("=")).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)])) : {});
const login = { DEMO_EMAIL: "demo.professional@example.com", DEMO_PASSWORD: readLogin().DEMO_PASSWORD || `Demo!${randomBytes(6).toString("base64url")}7a` };
writeFileSync(LOGIN_FILE, `# Login of the demo site, made by "npm run demo:build". Not in Git.\n${Object.entries(login).map(([key, value]) => `${key}=${value}`).join("\n")}\n`);

const trade = terms.find((term) => term.taxonomy === "primary_trade");
const user = (_id, email, role, first, last, meta = {}) => ({
  _id, email, login: email, slug: `${first}-${last}`.toLowerCase(), displayName: `${first} ${last}`, roles: [role], terms: {},
  meta: { first_name: first, last_name: last, ...meta },
});
const users = [
  user(IDS.professional, login.DEMO_EMAIL, "professional", "Demo", "Professional", { phone_number: "5550100100", primary_trade: text(trade?.name), credits: "20" }),
  user(IDS.owner, "demo.owner@example.com", "location", "Demo", "Owner"),
];
const userCredentials = [
  { _id: IDS.professional, hash: await hashPassword(login.DEMO_PASSWORD) },
  { _id: IDS.owner, hash: await hashPassword(randomBytes(24).toString("base64url")) }, // nobody logs in as the owner
];

// ---- write ----
const clean = cleaner();
for (const doc of chosen) {
  doc.authorId = IDS.owner;
  if (text(doc.meta.user_claim_id)) doc.meta.user_claim_id = String(IDS.owner);
}
for (const doc of [...brands, ...pages, ...articles.values(), ...otherContent, ...plans]) if ("authorId" in doc) doc.authorId = IDS.owner;

const collections = {
  locations: chosen.map(clean.location), brands: brands.map(clean.brand), pages: pages.map(clean.doc), articles: [...articles.values()].map(clean.doc),
  otherContent: otherContent.map(clean.doc), terms: terms.map(clean.doc), marketRecord, menuItems: menuItems.map(clean.doc), plans: plans.map(clean.doc),
  media: media.map(clean.media), settings: settings.map(clean.doc), users, userCredentials,
};

if (!TARGET.endsWith("_demo")) throw new Error("Refusing to clear a database that is not a demo database.");
await target.dropDatabase();
for (const [name, docs] of Object.entries(collections)) {
  await target.createCollection(name);
  if (docs.length) await target.collection(name).insertMany(docs);
  const indexes = await source.collection(name).indexes().catch(() => []);
  for (const { key, name: index } of indexes) if (index !== "_id_") await target.collection(name).createIndex(key);
}

// ---- sample activity, made by the application itself so that it has the right shape ----
process.env.MONGODB_URI = `${LOCAL_URI}/${TARGET}`;
Object.assign(process.env, { SITE_URL: "http://demo.local", DATA_SOURCE: "mongodb", AUTH_SOURCE: "mongodb", AUTH_WORDPRESS_BRIDGE: "false", MAIL_MODE: "outbox", MEDIA_DIR: "" });
const server = createApp({ port: 0, host: "127.0.0.1", allowedOrigins: new Set(["http://demo.local"]) }).listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const post = async (path, body, cookie = "") => {
  const response = await fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json", origin: "http://demo.local", cookie }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${path} answered ${response.status}: ${await response.text()}`);
  return response;
};
const session = (await post("/api/auth/login", { email: login.DEMO_EMAIL, password: login.DEMO_PASSWORD })).headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
const paid = collections.locations.filter((doc) => ["sff", "smm"].includes(text(doc.meta.subscription_name)));
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
for (const [index, doc] of paid.slice(0, 5).entries()) {
  await post("/api/actions/follow", { locationId: doc._id }, session);
  if (index < 3) await post("/api/actions/message", { locationId: doc._id, message: "Hi, is a suite available next month? (demo message)" }, session);
}
if (paid[3]) await post("/api/actions/tour", { locationId: paid[3]._id, dates: [day(3), day(5)] }, session);
server.close();
await disconnectMongoDB();
// give the demo account all its credits back and leave no sessions or test e-mails behind
for (const name of ["appUserState", "appLocationState", "appSessions", "mailOutbox"]) await target.collection(name).deleteMany({});

const report = [];
for (const { name } of await target.listCollections().toArray()) report.push({ collection: name, documents: await target.collection(name).countDocuments() });
console.table(report.sort((a, b) => a.collection.localeCompare(b.collection)));
console.log(`Markets: ${markets.map(([slug]) => slug.replace("salon-suites-for-rent-in-", "")).join(", ")}`);
console.log(`Done: database "${TARGET}". The demo login is in ${LOGIN_FILE}`);
await client.close();
process.exit(0);
