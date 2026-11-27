import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { IDS, seed } from "../helpers/data.js";
import { startApi } from "../helpers/setup.js";

let api;
let pro;
let owner;
const day = 86400000;

before(async () => {
  api = await startApi("salons");
  const { password } = await seed(api.db);
  const login = async (email) => (await api.call("/api/auth/login", { body: { email, password } })).session;
  pro = await login("pro@example.test");
  owner = await login("owner@example.test");
});
after(() => api.stop());

const get = (path, cookie = pro) => api.call(`/api/dashboard/${path}`, { cookie });
const act = (action, locationId, extra = {}) => api.call(`/api/actions/${action}`, { body: { locationId, ...extra }, cookie: pro });
const ids = (list) => list.map((item) => item.id);

describe("access", () => {
  it("is only for the logged-in professional", async () => {
    for (const path of ["salons", "preferences"]) {
      assert.equal((await get(path, "")).status, 401);
      assert.equal((await get(path, owner)).status, 403);
    }
    assert.equal((await api.call("/api/dashboard/preferences", { body: {}, cookie: pro, origin: "http://evil.test" })).status, 403);
  });
});

describe("my salons", () => {
  it("is empty at first", async () => {
    assert.deepEqual((await get("salons")).data, { requested: [], followed: [], touring: [], reserved: [], archived: [] });
  });

  it("puts locations into their sections", async () => {
    await act("offer", IDS.claimed);
    await act("follow", IDS.smm);
    await act("tour", IDS.unclaimed, { dates: [new Date(Date.now() + 2 * day).toISOString().slice(0, 10)] });
    const { data } = await get("salons");
    assert.deepEqual(ids(data.requested), [IDS.claimed]);
    assert.deepEqual(ids(data.followed), [IDS.claimed, IDS.smm]);
    assert.deepEqual(ids(data.touring), [IDS.unclaimed]);
    assert.equal(data.requested[0].status, "Offer pending");
    assert.equal(data.requested[0].answered, false);
    assert.equal(data.touring[0].tourRequested, true);
    assert.equal(data.followed[1].tourRequested, false);
    assert.doesNotMatch(JSON.stringify(data), /@example\.test|user_claim_id/);
  });

  it("moves an answered request to Reserved, and an old offer to the archive", async () => {
    await api.db.collection("instaoffer").insertMany([
      { _id: 1, location_id: IDS.claimed, duration_time: "14 days" },
      { _id: 2, location_id: IDS.smm, duration_time: "1 week" },
      { _id: 3, location_id: IDS.disabled, duration_time: "" },
    ]);
    await api.db.collection("instaofferdetails").insertMany([
      { _id: 10, insta_id: 2, checked_details: "no", rent_from_amount: "999" },
      { _id: 11, insta_id: 2, checked_details: "yes", rent_from_amount: "150", rent_from_duration: "Week", minimum_rental_period_days: "3", minimum_rental_period_duration: "Months" },
    ]);
    const offer = (_id, locationId, ago) => ({ _id, location_id: locationId, from_user_id: IDS.owner, to_user_id: IDS.professional, subject: "Priya, heres your offer from them", insta_offer: 2, created_at: new Date(Date.now() - ago) });
    await api.db.collection("messages").insertMany([offer(1, IDS.claimed, day), offer(2, IDS.smm, 30 * day), offer(3, IDS.disabled, day)]);

    const { data } = await get("salons");
    assert.deepEqual(data.requested, []);
    assert.deepEqual(ids(data.reserved), [IDS.claimed]);
    assert.equal(data.reserved[0].status, "Offer Requested");
    assert.deepEqual(ids(data.archived), [IDS.smm]);
    assert.deepEqual(data.archived[0].offer, { amount: "150", terms: "per Week for 3 Months", validity: "Expired" });
  });

  it("leaves out hidden and removed locations", async () => {
    await api.db.collection("locations").updateOne({ _id: IDS.smm }, { $set: { "meta.hide_status": "yes" } });
    await api.db.collection("locations").updateOne({ _id: IDS.unclaimed }, { $set: { status: "trash" } });
    const { data } = await get("salons");
    assert.deepEqual(ids(data.followed), [IDS.claimed]);
    assert.deepEqual(data.touring, []);
    assert.deepEqual(data.archived, []);
  });
});

describe("preferences", () => {
  const save = (body) => api.call("/api/dashboard/preferences", { body, cookie: pro });

  it("starts with the theme's defaults or the WordPress choice", async () => {
    assert.deepEqual((await get("preferences")).data, { marketing: "email", account: "both" });
    await api.db.collection("users").updateOne({ _id: IDS.professional }, { $set: { "meta.acc_noti_pref": "sms" } });
    assert.deepEqual((await get("preferences")).data, { marketing: "email", account: "sms" });
  });

  it("saves a valid choice without changing the copied user", async () => {
    assert.deepEqual((await save({ marketing: "none", account: "email" })).data, { marketing: "none", account: "email" });
    assert.deepEqual((await get("preferences")).data, { marketing: "none", account: "email" });
    const user = await api.db.collection("users").findOne({ _id: IDS.professional });
    assert.equal(user.meta.acc_noti_pref, "sms");
    assert.notEqual(user.appOwned, true);
  });

  it("refuses other values", async () => {
    for (const body of [{}, { marketing: "sms", account: "both" }, { marketing: "email", account: "<x>" }]) {
      assert.equal((await save(body)).status, 400);
    }
  });
});
