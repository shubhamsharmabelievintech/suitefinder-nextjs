import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { IDS, seed } from "../helpers/data.js";
import { startApi } from "../helpers/setup.js";

let api;
let password;
let pro;
let owner;
const login = async (email) => (await api.call("/api/auth/login", { body: { email, password } })).session;
before(async () => {
  api = await startApi("dashboard");
  ({ password } = await seed(api.db));
  pro = await login("pro@example.test");
  owner = await login("owner@example.test");
});
after(() => api.stop());

const get = (path, cookie = pro) => api.call(`/api/dashboard/${path}`, { cookie });
const post = (path, body = {}, cookie = pro) => api.call(`/api/dashboard/${path}`, { body, cookie });
const user = () => api.db.collection("users").findOne({ _id: IDS.professional });

describe("access", () => {
  it("is only for logged-in professionals", async () => {
    for (const path of ["profile", "saved"]) {
      assert.equal((await get(path, "")).status, 401, path);
      assert.equal((await get(path, owner)).status, 403, path);
    }
    for (const path of ["profile", "profile/phone-code", "deactivate", "saved/remove"]) {
      assert.equal((await post(path, {}, "")).status, 401, path);
      assert.equal((await post(path, {}, owner)).status, 403, path);
      assert.equal((await api.call(`/api/dashboard/${path}`, { body: {}, cookie: pro, origin: "http://evil.test" })).status, 403, path);
    }
  });
});

describe("followed locations", () => {
  const follow = (id) => api.call("/api/actions/follow", { body: { locationId: id }, cookie: pro });

  it("is empty at first", async () => {
    assert.deepEqual((await get("saved")).data, { total: 0, items: [] });
  });

  it("lists three at a time, without private data", async () => {
    for (const id of [IDS.claimed, IDS.smm, IDS.unclaimed, IDS.disabled]) await follow(id);
    const first = (await get("saved")).data;
    assert.equal(first.total, 4);
    assert.deepEqual(first.items.map((item) => item.id), [IDS.claimed, IDS.smm, IDS.unclaimed]);
    assert.equal(first.items[0].url, "/locations/fave-suites");
    assert.equal(first.items[0].sff, true);
    assert.doesNotMatch(JSON.stringify(first), /@example\.test|user_claim_id/);
    assert.deepEqual((await get("saved?offset=3")).data.items.map((item) => item.id), [IDS.disabled]);
  });

  it("removes a location, even when it is no longer published", async () => {
    await api.db.collection("locations").updateOne({ _id: IDS.claimed }, { $set: { status: "draft" } });
    assert.equal((await get("saved")).data.total, 3);
    assert.equal((await post("saved/remove", { locationId: IDS.claimed })).status, 200);
    assert.equal(await api.db.collection("savedLocations").countDocuments({ location_id: IDS.claimed }), 0);
    assert.equal(await api.db.collection("activities").countDocuments({ location_id: IDS.claimed, category: "Follow" }), 0);
    assert.equal((await post("saved/remove", { locationId: "x" })).status, 400);
  });
});

describe("profile", () => {
  const details = { firstName: "Priya", lastName: "Shah", phone: "5550001111", trade: 51 };

  it("shows the current values", async () => {
    const { data } = await get("profile");
    assert.equal(data.email, "pro@example.test");
    assert.equal(data.phone, "5550001111");
    assert.equal(data.trade, 50);
    assert.equal(data.trades.length, 2);
  });

  it("saves name and specialty and keeps the user through migration", async () => {
    const result = await post("profile", { ...details, firstName: "Pri", email: "other@example.test", roles: ["administrator"] });
    assert.equal(result.status, 200);
    assert.equal(result.data.firstName, "Pri");
    assert.equal(result.data.trade, 51);
    const stored = await user();
    assert.equal(stored.email, "pro@example.test", "the e-mail cannot be changed");
    assert.deepEqual(stored.roles, ["professional"]);
    assert.equal(stored.meta.primary_trade, "Hair & Nails");
    assert.equal(stored.appOwned, true);
    assert.equal((await api.call("/api/auth/me", { cookie: pro })).data.user.firstName, "Pri");
  });

  it("checks the fields", async () => {
    for (const [field, value] of [["firstName", " "], ["lastName", ""], ["phone", "123"], ["trade", 999]]) {
      assert.equal((await post("profile", { ...details, [field]: value })).data.field, field);
    }
  });

  it("changes the phone number only with a confirmed code", async () => {
    const changed = { ...details, phone: "5552223333" };
    assert.equal((await post("profile", changed)).data.field, "otp");
    const { data } = await post("profile/phone-code", { phone: "(555) 222-3333" });
    assert.equal((await post("profile", { ...changed, verificationId: data.verificationId })).data.field, "otp", "not confirmed yet");
    const code = (await api.mail("5552223333")).text.match(/\d{4}/)[0];
    await api.call("/api/auth/signup/verify", { body: { verificationId: data.verificationId, code } });
    assert.equal((await post("profile", { ...details, phone: "5554445555", verificationId: data.verificationId })).data.field, "otp", "other number");
    assert.equal((await post("profile", { ...changed, verificationId: data.verificationId })).status, 200);
    assert.equal((await user()).meta.phone_number, "5552223333");
  });

  it("deactivates the account until the next login", async () => {
    const result = await post("deactivate");
    assert.equal(result.status, 200);
    assert.match(result.setCookies.join("\n"), /sf_app_session=; [^\n]*Max-Age=0/);
    assert.equal((await get("profile")).status, 401);
    const state = () => api.db.collection("appUserState").findOne({ _id: IDS.professional });
    assert.equal((await state()).deactivated, "yes");
    pro = await login("pro@example.test");
    assert.equal((await state()).deactivated, "no");
  });
});
