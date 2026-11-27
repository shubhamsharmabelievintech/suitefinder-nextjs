import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { IDS, seed } from "../helpers/data.js";
import { startApi } from "../helpers/setup.js";

let api;
let pro;
let owner;
before(async () => {
  api = await startApi("actions");
  const { password } = await seed(api.db);
  const login = async (email) => (await api.call("/api/auth/login", { body: { email, password } })).session;
  pro = await login("pro@example.test");
  owner = await login("owner@example.test");
});
after(() => api.stop());

const act = (action, locationId, extra = {}, cookie = pro) => api.call(`/api/actions/${action}`, { body: { locationId, ...extra }, cookie });
const count = (name, filter = {}) => api.db.collection(name).countDocuments(filter);
const credits = async () => (await api.db.collection("appUserState").findOne({ _id: IDS.professional }))?.credits;
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const clearMail = () => api.db.collection("mailOutbox").deleteMany({});
const mailTo = async () => (await api.db.collection("mailOutbox").find().toArray()).map((mail) => mail.to).sort();

describe("who may act", () => {
  it("needs a logged-in professional", async () => {
    for (const action of ["follow", "message", "offer", "tour"]) {
      assert.equal((await act(action, IDS.claimed, {}, "")).status, 401, action);
      assert.equal((await act(action, IDS.claimed, {}, owner)).status, 403, action);
    }
    assert.equal(await count("savedLocations"), 0);
  });

  it("refuses invalid and unpublished locations", async () => {
    assert.equal((await act("follow", "500")).status, 400);
    assert.equal((await act("follow", -1)).status, 400);
    assert.equal((await act("follow", 999999)).status, 400);
    assert.equal((await act("follow", IDS.hidden)).status, 400);
  });
});

describe("follow", () => {
  it("saves a claimed location and tells its owner", async () => {
    const result = await act("follow", IDS.claimed);
    assert.equal(result.data.type, "dataInserted");
    assert.equal(result.data.viewer.following, true);
    const saved = await api.db.collection("savedLocations").findOne();
    assert.ok(saved._id > 1e9 && saved.appOwned);
    assert.equal(await count("notifications", { category: "Follow", to_user_id: IDS.owner }), 1);
    assert.equal(await count("activities", { category: "Follow", global_id: saved._id }), 1);
  });

  it("removes it again together with its activity", async () => {
    const result = await act("follow", IDS.claimed);
    assert.equal(result.data.type, "dataDeleted");
    assert.equal(result.data.viewer.following, false);
    assert.equal(await count("savedLocations"), 0);
    assert.equal(await count("activities", { category: "Follow" }), 0);
    assert.equal(await count("appDeletions"), 0, "records of this application need no note");
  });

  it("notes a removed WordPress record so that migration does not bring it back", async () => {
    await api.db.collection("savedLocations").insertOne({ _id: 42, user_id: IDS.professional, location_id: IDS.claimed });
    assert.equal((await act("follow", IDS.claimed)).data.type, "dataDeleted");
    assert.deepEqual(await api.db.collection("appDeletions").findOne({}, { projection: { _id: 0 } }), { collection: "savedLocations", recordId: 42 });
  });

  it("e-mails an unclaimed location", async () => {
    await clearMail();
    await act("follow", IDS.unclaimed);
    const mail = await api.mail("cms@example.test");
    assert.equal(mail.subject, "Priya started following Open Chairs");
    assert.doesNotMatch(mail.text, /<|\{/);
    assert.match(mail.text, /http:\/\/site\.test\/locations\/open-chairs/);
  });
});

describe("message and offer", () => {
  it("needs a message", async () => {
    const result = await act("message", IDS.claimed, { message: "   " });
    assert.equal(result.status, 400);
    assert.equal(result.data.message, "Please write the message");
    assert.equal(await credits(), undefined, "no credit is used");
  });

  it("sends a message to a claimed location and uses one credit", async () => {
    await clearMail();
    assert.equal((await act("message", IDS.claimed, { message: " Hello there " })).status, 200);
    const stored = await api.db.collection("messages").findOne({ location_id: IDS.claimed });
    assert.equal(stored.body, "Hello there");
    assert.equal(stored.subject, "Priya sent a message to Fave Suites location");
    assert.equal(stored.to_user_id, IDS.owner);
    assert.equal(await credits(), 19);
    assert.equal(await count("notifications", { category: "Message" }), 1);
    assert.deepEqual(await mailTo(), []);
    assert.equal((await api.db.collection("users").findOne({ _id: IDS.professional })).meta.credits, "20", "the copied user is not changed");
  });

  it("requests an offer: message, follow and button state", async () => {
    await api.db.collection("savedLocations").deleteMany({});
    const result = await act("offer", IDS.claimed);
    assert.equal(result.data.viewer.pricingRequested, true);
    assert.equal(result.data.viewer.following, true);
    const stored = await api.db.collection("messages").findOne({ subject: /requested/ });
    assert.equal(stored.body, "Priya is searching for a salon rental and requested an offer for Fave Suites");
    assert.equal(stored.insta_offer, 0);
    assert.equal(await credits(), 18);
  });

  it("writes to an unclaimed location by e-mail as well", async () => {
    await clearMail();
    await act("offer", IDS.unclaimed);
    assert.equal((await api.mail("cms@example.test")).subject, "Priya requested pricing at your unclaimed Open Chairs");
  });

  it("stops when no credit is left", async () => {
    await api.db.collection("appUserState").updateOne({ _id: IDS.professional }, { $set: { credits: 1 } });
    const before = await count("messages");
    const results = await Promise.all([act("message", IDS.claimed, { message: "a" }), act("message", IDS.claimed, { message: "b" })]);
    assert.deepEqual(results.map((result) => result.status).sort(), [200, 400]);
    assert.equal(results.find((result) => result.status === 400).data.message, "your monthly credit limit has been exceeds!");
    assert.equal(await count("messages"), before + 1);
    assert.equal(await credits(), 0);
    await api.db.collection("appUserState").updateOne({ _id: IDS.professional }, { $set: { credits: 20 } });
  });
});

describe("activities", () => {
  it("are recorded for messages and offer requests of claimed locations, with the professional's name", async () => {
    const found = await api.db.collection("activities").find({ location_id: IDS.claimed, category: { $in: ["Dm Price", "Request Price"] } }).toArray();
    assert.ok(found.some((item) => item.category === "Dm Price"));
    assert.ok(found.some((item) => item.category === "Request Price"));
    for (const item of found) {
      assert.equal(item.profName, "Priya Shah");
      assert.equal(item.accept_enquiry, "On");
      assert.equal(item.global_id, 0);
      assert.equal(item.primary_trade, "Barber");
      assert.ok(item.appOwned);
    }
    assert.equal(await count("activities", { location_id: IDS.unclaimed }), 0, "none for a location that has not joined");
  });

  it("use up the free leads of the smm plan", async () => {
    await api.db.collection("appLocationState").deleteOne({ _id: IDS.smm });
    await act("message", IDS.smm, { message: "one" });
    await act("message", IDS.smm, { message: "two" });
    const access = (await api.db.collection("activities").find({ location_id: IDS.smm, category: "Dm Price" }).sort({ _id: 1 }).toArray()).map((item) => item.accept_enquiry);
    assert.deepEqual(access, ["On", "Off"], "one free lead was left in the sample data");
    // put things back for the tests below
    await api.db.collection("appLocationState").deleteOne({ _id: IDS.smm });
    await api.db.collection("appUserState").updateOne({ _id: IDS.professional }, { $set: { credits: 20 } });
  });
});

describe("tour request", () => {
  it("needs dates within the next two weeks", async () => {
    for (const dates of [[], ["tomorrow"], [day(-3)], [day(40)]]) {
      const result = await act("tour", IDS.claimed, { dates });
      assert.equal(result.data.message, "Please select the dates!");
    }
    assert.equal(await count("tourRequests"), 0);
  });

  it("sends the lead of a SuiteFinder Fave to its owner, once in 30 days", async () => {
    await clearMail();
    const result = await act("tour", IDS.claimed, { dates: [day(3), day(2), day(2)] });
    assert.equal(result.data.viewer.tourRequested, true);
    const tour = await api.db.collection("tourRequests").findOne({ location_id: IDS.claimed });
    assert.equal(tour.selected_dates, `${day(2)}, ${day(3)}`);
    assert.equal(await count("messages", { tour_request: "yes" }), 1);
    assert.equal(await count("activities", { category: "Tour Request", profName: "Priya Shah", accept_enquiry: "On" }), 1);
    assert.deepEqual(await mailTo(), ["owner@example.test"]);
    assert.equal(await credits(), 19);

    await act("tour", IDS.claimed, { dates: [day(5)] });
    assert.equal(await count("tourRequests"), 1);
    assert.equal(await credits(), 19);
  });

  it("gives the second free lead of the smm plan, but not a third", async () => {
    await clearMail();
    await act("tour", IDS.smm, { dates: [day(2)] });
    assert.deepEqual(await mailTo(), ["owner@example.test"]);
    await api.db.collection("tourRequests").deleteMany({ location_id: IDS.smm });
    await clearMail();
    await act("tour", IDS.smm, { dates: [day(2)] });
    assert.deepEqual(await mailTo(), [], "paid leads come with the payment step");
    assert.equal(await count("tourRequests", { location_id: IDS.smm }), 1);
  });

  it("hides the professional's details from a location that has not joined", async () => {
    await clearMail();
    await act("tour", IDS.unclaimed, { dates: [day(2)] });
    assert.deepEqual(await mailTo(), ["cms@example.test", "pro@example.test"]);
    const lead = await api.mail("cms@example.test");
    assert.doesNotMatch(lead.text, /Priya Shah|pro@example\.test|5550001111/);
    assert.match(lead.text, /Pr\*\*\*\*/);
  });

  it("informs both sides when tours are switched off", async () => {
    await clearMail();
    await act("tour", IDS.disabled, { dates: [day(2)] });
    const sent = await api.db.collection("mailOutbox").find().toArray();
    assert.ok(sent.some((mail) => mail.to === "owner@example.test" && mail.subject === "Tour disabled"));
    assert.ok(sent.some((mail) => mail.to === "pro@example.test"));
  });
});

describe("views and button states", () => {
  it("counts one view per visitor and day", async () => {
    const view = (cookie, from) => api.call("/api/actions/view", { body: { locationId: IDS.claimed }, cookie, from });
    assert.equal((await view("", "192.0.2.1")).data.counted, true);
    assert.equal((await view("", "192.0.2.1")).data.counted, false);
    assert.equal((await view("", "192.0.2.2")).data.counted, true);
    assert.equal((await view(pro, "192.0.2.1")).data.counted, true);
    assert.equal((await view(owner, "192.0.2.3")).data.counted, false, "owners are not counted");
    assert.equal((await api.db.collection("appLocationState").findOne({ _id: IDS.claimed })).views, 3);
    assert.equal((await act("view", 999999)).data.counted, false);
  });

  it("returns the states of several cards to professionals only", async () => {
    const ids = [IDS.claimed, IDS.smm, "bad", -4];
    const { data } = await api.call("/api/actions/state", { body: { ids }, cookie: pro });
    assert.deepEqual(Object.keys(data.states), [String(IDS.claimed), String(IDS.smm)]);
    assert.equal(data.states[IDS.claimed].tourRequested, true);
    assert.deepEqual((await api.call("/api/actions/state", { body: { ids } })).data.states, {});
  });

  it("shows the states on the location page of the logged-in professional", async () => {
    const { data } = await api.call("/api/location-pages/fave-suites", { cookie: pro });
    assert.equal(data.data.viewer.role, "professional");
    assert.equal(data.data.viewer.tourRequested, true);
    assert.equal(data.data.viewer.pricingRequested, true);
  });
});
