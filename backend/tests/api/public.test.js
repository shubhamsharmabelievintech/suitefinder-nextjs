import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { IDS, seed } from "../helpers/data.js";
import { startApi } from "../helpers/setup.js";

let api;
before(async () => {
  api = await startApi("public");
  await seed(api.db);
});
after(() => api.stop());

describe("server", () => {
  it("reports that it and the database are up", async () => {
    const { status, data } = await api.call("/api/health");
    assert.equal(status, 200);
    assert.deepEqual(data, { ok: true, database: "up" });
  });

  it("sets security headers and hides the framework", async () => {
    const { headers } = await api.call("/api/health");
    assert.equal(headers.get("cache-control"), "no-store");
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.equal(headers.get("x-powered-by"), null);
  });

  it("answers 404 for unknown addresses", async () => {
    assert.equal((await api.call("/api/nope")).status, 404);
    assert.equal((await api.call("/other")).status, 404);
  });

  it("refuses changing requests from another website or without an origin", async () => {
    const paths = ["login", "logout", "signup/otp", "signup/verify", "profile/code", "profile/verify", "forgot", "reset"].map((name) => `/api/auth/${name}`);
    for (const name of ["follow", "message", "offer", "tour", "view", "state"]) paths.push(`/api/actions/${name}`);
    paths.push("/api/contact");
    for (const path of paths) {
      assert.equal((await api.call(path, { body: {}, origin: "http://evil.test" })).status, 403, path);
      assert.equal((await api.call(path, { body: {}, origin: null })).status, 403, path);
    }
  });

  it("treats broken JSON as an empty request and refuses very large ones", async () => {
    assert.equal((await api.call("/api/auth/forgot", { raw: "{broken" })).status, 400);
    assert.equal((await api.call("/api/contact", { raw: JSON.stringify({ message: "x".repeat(200_000) }) })).status, 413);
  });
});

describe("home and listing", () => {
  it("returns the layout, the home page and nearby locations", async () => {
    assert.equal((await api.call("/api/pages/layout")).status, 200);
    assert.equal((await api.call("/api/pages/home")).status, 200);
    const layout = (await api.call("/api/pages/layout")).data.data;
    assert.ok(Array.isArray(layout.headerMenu) && layout.footer);
    const nearby = await api.call("/api/nearby?slug=salon-suites-for-rent-in-philadelphia");
    assert.equal(nearby.status, 200);
    assert.ok(Array.isArray(nearby.data.locations));
    assert.equal((await api.call("/api/nearby?slug=../x")).status, 400);
    assert.equal((await api.call("/api/nearby")).status, 400);
  });

  it("finds markets by name and zip", async () => {
    for (const q of ["phila", "191"]) {
      const { data } = await api.call(`/api/markets?q=${q}`);
      assert.equal(data.results[0].market, "Philadelphia");
    }
    assert.deepEqual((await api.call("/api/markets?q=")).data.results, []);
  });

  it("always names a market for the visitor", async () => {
    const { status, data } = await api.call("/api/location");
    assert.equal(status, 200);
    assert.ok(data.market && data.zip && data.slug);
  });

  it("returns a market with its visible locations and no private fields", async () => {
    const market = (await api.call("/api/listing/markets/salon-suites-for-rent-in-philadelphia")).data.data;
    assert.equal(market.name, "Philadelphia");
    const { data } = await api.call(`/api/listing/markets/${market.id}/locations?name=Philadelphia`);
    const ids = data.data.map((item) => item.id);
    assert.ok(ids.includes(IDS.claimed) && ids.includes(IDS.unclaimed));
    assert.ok(!ids.includes(IDS.hidden));
    assert.doesNotMatch(JSON.stringify(data), /example\.test|user_claim_id|owner_email/);
    assert.equal((await api.call("/api/listing/markets/unknown")).data.data, null);
    assert.equal((await api.call("/api/listing/markets/abc/locations")).status, 400);
  });

  it("returns city pages", async () => {
    const cityState = await api.call("/api/listing/city-states/salon-suites-and-chairs-for-rent-in-testville-pa");
    assert.equal(cityState.data.data.market.name, "Philadelphia");
    const city = await api.call("/api/listing/cities/testville?page=1");
    assert.ok(city.data.data);
    assert.doesNotMatch(JSON.stringify(city.data), /example\.test/);
    assert.equal((await api.call("/api/listing/cities/nowhere")).data.data, null);
  });
});

describe("locations, brands and content", () => {
  it("returns a location page for a logged-out visitor", async () => {
    const { status, data } = await api.call("/api/location-pages/fave-suites");
    assert.equal(status, 200);
    assert.equal(data.data.id, IDS.claimed);
    assert.equal(data.data.viewer.role, null);
    assert.doesNotMatch(JSON.stringify(data), /fave@example\.test|owner@example\.test/);
    assert.equal((await api.call("/api/location-pages/hidden-studio")).data.data.hidden, true);
    assert.equal((await api.call("/api/location-pages/nothing")).data.data, null);
  });

  it("returns the side panel data", async () => {
    const { status, data } = await api.call(`/api/locations/${IDS.claimed}`);
    assert.equal(status, 200);
    assert.equal(data.viewer.following, false);
    assert.doesNotMatch(JSON.stringify(data), /example\.test/);
    assert.equal((await api.call(`/api/locations/${IDS.hidden}`)).status, 404);
    assert.equal((await api.call("/api/locations/abc")).status, 400);
  });

  it("returns a brand and its locations, with scripts removed", async () => {
    const page = await api.call("/api/brands/test-brand");
    assert.equal(page.data.data.name, "Test Brand");
    assert.doesNotMatch(page.data.data.intro, /script|alert/);
    const list = await api.call("/api/brands/test-brand/locations?market=Philadelphia");
    assert.ok(list.data.locations.length >= 4);
    assert.equal((await api.call("/api/brands/test-brand/locations")).status, 400);
    assert.equal((await api.call("/api/brands/missing/locations?market=Philadelphia")).status, 404);
    assert.equal((await api.call("/api/brands/missing")).data.data, null);
  });

  it("returns published pages and articles only, with scripts removed", async () => {
    const about = (await api.call("/api/content/about-us")).data.data;
    assert.equal(about.kind, "page");
    assert.doesNotMatch(about.html, /script|alert/);
    assert.equal((await api.call("/api/content/first-article")).data.data.title, "First & article");
    assert.equal((await api.call("/api/content/draft-page")).data.data, null);
    assert.equal((await api.call("/api/content/about-us?page=2")).data.data, null);
    assert.equal((await api.call("/api/content/about-us?page=x")).data.data, null);
  });
});

describe("contact form", () => {
  const message = { name: "Visitor", email: "visitor@example.test", subject: "Hello", message: "Question", page: "contact-us" };
  const stored = () => api.db.collection("contactMessages").countDocuments();

  it("stores a valid message", async () => {
    assert.equal((await api.call("/api/contact", { body: message })).status, 200);
    assert.equal(await stored(), 1);
  });

  it("refuses incomplete messages and ignores bots", async () => {
    assert.equal((await api.call("/api/contact", { body: { ...message, email: "wrong" } })).status, 400);
    assert.equal((await api.call("/api/contact", { body: { ...message, website: "spam" } })).status, 200);
    assert.equal(await stored(), 1);
  });

  it("allows ten messages per visitor in ten minutes", async () => {
    let last;
    for (let i = 0; i < 11; i++) last = await api.call("/api/contact", { body: message, from: "192.0.2.50" });
    assert.equal(last.status, 429);
  });
});
