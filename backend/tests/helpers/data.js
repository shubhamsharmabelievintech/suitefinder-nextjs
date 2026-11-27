import { hashPassword } from "../../src/services/auth/password.js";
import { newPassword } from "./setup.js";

// A small copy of the data shapes that `npm run migrate` produces.

const term = (termId, name, slug, extra = {}) => ({ termId, name, slug, ...extra });
const MARKET = term(10, "Philadelphia", "salon-suites-for-rent-in-philadelphia");
const CITY = term(20, "Testville", "testville");
const CITY_STATE = term(30, "Testville, PA", "salon-suites-and-chairs-for-rent-in-testville-pa");
const STATE = term(40, "PA", "pa");

export const IDS = { professional: 101, owner: 102, claimed: 500, smm: 501, unclaimed: 502, disabled: 503, hidden: 504, brand: 600 };

function location(id, name, meta) {
  return {
    _id: id,
    title: name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    status: "publish",
    createdAt: new Date(Date.UTC(2025, 0, 1) + id * 1000),
    authorId: IDS.owner,
    terms: { market: [MARKET], city: [CITY], "city-state": [CITY_STATE], state: [STATE] },
    meta: { market_acf: "Philadelphia", brand_name_acf: "Test Brand", latitude_acf: "39.95", longitude_acf: "-75.16", zip_acf: "19111", ...meta },
    _syncRun: "test",
  };
}

export async function seed(db) {
  const password = newPassword();
  const hash = await hashPassword(password);
  const user = (id, email, role, meta) => ({ _id: id, email, login: email, slug: `u${id}`, displayName: "Test User", roles: [role], meta, terms: {} });
  await db.collection("users").insertMany([
    user(IDS.professional, "pro@example.test", "professional", { first_name: "Priya", last_name: "Shah", phone_number: "5550001111", primary_trade: "Barber", credits: "20" }),
    user(IDS.owner, "owner@example.test", "location", { first_name: "Omar", last_name: "Khan" }),
  ]);
  await db.collection("userCredentials").insertMany([IDS.professional, IDS.owner].map((_id) => ({ _id, hash })));

  await db.collection("settings").insertMany(
    Object.entries({
      home: "http://wordpress.test",
      theme_mods_suitefinder: { nav_menu_locations: { header_menu: 1, footer_main_menu: 2 } },
      "options_follower_mail_content_for_location_user_follower_mail_subject": "{follower_name} started following {location_name}",
      "options_follower_mail_content_for_location_user_follower_mail_content": "<p>{follower_name} follows <a href=\"{location}\">{location_name}</a></p>",
      "options_location_operator_mail-_content_location_owner_mail-_subject": "SuiteFinder Tour Request",
      "options_location_operator_mail-_content_location_owner_content": "<p>New tour request from {name} ({email}, {phone}) on {date}</p>",
      "options_tour_now_-_not_accepting_tour_now_-_not_accepting-_subject": "Tour disabled",
      "options_tour_now_-_not_accepting_tour_now_-_not_accepting-_content": "<p>Enable tours: {location}</p>",
      "options_tour_now_disabledunclaimed_tour_now_disabledunclaimed-_subject": "We received your tour request",
      "options_tour_now_disabledunclaimed_tour_now_disabledunclaimed": "<p>Thanks. More: {url} {locationName}</p>",
      "options_unclaimed_locations_mail_uncliamed_mail_subject": "A qualified lead wants to tour",
      "options_unclaimed_locations_mail_uncliamed_mail_content": "<p>{name} {email} {phone} {date} {location_name}</p>",
    }).map(([_id, value]) => ({ _id, value })),
  );
  await db.collection("terms").insertMany([
    { ...MARKET, taxonomy: "market", meta: {} },
    { ...CITY, taxonomy: "city", meta: {} },
    { ...CITY_STATE, taxonomy: "city-state", meta: { parent_market: "Philadelphia", zip: "19111" } },
    { termId: 50, name: "Barber", slug: "barber", taxonomy: "primary_trade" },
    { termId: 51, name: "Hair &amp; Nails", slug: "hair-nails", taxonomy: "primary_trade" },
  ]);
  const claimed = { location_claim_status: "claimed", user_claim_id: String(IDS.owner), subscription_id: "9" };
  await db.collection("locations").insertMany([
    location(IDS.claimed, "Fave Suites", { ...claimed, subscription_name: "sff", owner_email: "fave@example.test" }),
    location(IDS.smm, "Growth Suites", { ...claimed, subscription_name: "smm", smm_free_leads_count: "1" }),
    location(IDS.unclaimed, "Open Chairs", { owner_email: "cms@example.test" }),
    location(IDS.disabled, "Quiet Studio", { user_claim_id: String(IDS.owner), tour_action: "Off" }),
    location(IDS.hidden, "Hidden Studio", { hide_status: "yes" }),
  ]);
  await db.collection("brands").insertOne({ _id: IDS.brand, slug: "test-brand", title: "Test Brand", status: "publish", createdAt: new Date(), meta: { header_paragraph: "<p>Hello<script>alert(1)</script></p>" } });
  await db.collection("pages").insertMany([
    { _id: 700, slug: "about-us", title: "About us", status: "publish", parentId: 0, content: "<p>About<script>alert(1)</script></p>", meta: {} },
    { _id: 701, slug: "draft-page", title: "Draft", status: "draft", parentId: 0, content: "secret", meta: {} },
  ]);
  await db.collection("articles").insertOne({ _id: 800, slug: "first-article", title: "First &amp; article", status: "publish", createdAt: new Date(Date.UTC(2025, 5, 1)), content: "<p>Body</p>", meta: {}, terms: {} });
  await db.collection("marketRecord").insertOne({ _id: 1, query_terms: "19111 philadelphia pa", results: "19111 - Philadelphia", zip_selected: "19111", market_selected: "Philadelphia", rank: 5 });
  return { password };
}
