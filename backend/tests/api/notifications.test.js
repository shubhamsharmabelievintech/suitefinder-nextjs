import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { IDS, seed } from "../helpers/data.js";
import { startApi } from "../helpers/setup.js";

let api;
let pro;
let owner;
let timeAgo;
const minute = 60000;
const day = 86400000;

before(async () => {
  api = await startApi("notifications");
  ({ timeAgo } = await import("../../src/services/notifications/notifications.js"));
  const { password } = await seed(api.db);
  const login = async (email) => (await api.call("/api/auth/login", { body: { email, password } })).session;
  pro = await login("pro@example.test");
  owner = await login("owner@example.test");
  await api.db.collection("settings").insertOne({ _id: "timezone_string", value: "America/New_York" });
});
after(() => api.stop());

const list = (cookie) => api.call("/api/notifications", { cookie });

describe("time ago", () => {
  it("reads like WordPress", () => {
    const now = new Date();
    const ago = (ms) => timeAgo(new Date(now - ms), now);
    assert.equal(ago(5000), "5 seconds ago");
    assert.equal(ago(minute), "1 min ago");
    assert.equal(ago(45 * minute), "45 mins ago");
    assert.equal(ago(3 * 60 * minute), "3 hours ago");
    assert.equal(ago(2 * day), "2 days ago");
  });
});

describe("notifications", () => {
  it("need a login", async () => {
    assert.equal((await list("")).status, 401);
    assert.deepEqual((await list(pro)).data, { items: [] });
  });

  it("reach the location owner when a professional acts", async () => {
    await api.call("/api/actions/follow", { body: { locationId: IDS.claimed }, cookie: pro });
    await api.call("/api/actions/message", { body: { locationId: IDS.claimed, message: "Hi" }, cookie: pro });
    const { data } = await list(owner);
    assert.deepEqual(data.items.map((item) => item.text), ["Priya S. sent you a message at Fave Suites", "Priya S. started following your location Fave Suites."]);
    assert.equal(data.items[0].today, true);
    assert.equal(data.items[0].initial, "P");
    assert.doesNotMatch(JSON.stringify(data), /Shah|@example\.test|5550001111/);
    assert.deepEqual((await list(pro)).data.items, [], "nobody sees notifications of others");
  });

  it("show a professional what locations did, for five days, reading WordPress times in the site's zone", async () => {
    const now = Date.now();
    // WordPress rows hold the New York clock (4 or 5 hours behind UTC), written as if it were UTC
    const wordpress = (_id, category, ago) => ({ _id, category, to_user_id: IDS.professional, from_user_id: IDS.owner, location_id: IDS.claimed, created_at: new Date(now - ago - 5 * 3600000) });
    await api.db.collection("notifications").insertMany([
      wordpress(1, "My Offer", 10 * minute),
      wordpress(2, "Message", 3 * day),
      wordpress(3, "Message", 6 * day),
    ]);
    const { data } = await list(pro);
    assert.deepEqual(data.items.map((item) => item.id), [1, 2]);
    assert.equal(data.items[0].text, "Fave Suites sent you an Offer");
    assert.equal(data.items[0].initial, "F");
    assert.ok(Math.abs(data.items[0].at - (now - 10 * minute)) <= 3600000 + 5000, "converted from the site clock");
    assert.equal(data.items[1].text, "Fave Suites sent you a message");
    assert.equal(data.items[1].today, false);
    assert.equal(data.items[1].ago, "3 days ago");
  });
});
