import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { IDS, seed } from "../helpers/data.js";
import { startApi } from "../helpers/setup.js";

let api;
let pro;
let owner;
const day = 86400000;

before(async () => {
  api = await startApi("inbox");
  const { password } = await seed(api.db);
  const login = async (email) => (await api.call("/api/auth/login", { body: { email, password } })).session;
  pro = await login("pro@example.test");
  owner = await login("owner@example.test");
  const message = (_id, locationId, from, to, body, ago, extra = {}) => ({
    _id,
    location_id: locationId,
    from_user_id: from,
    to_user_id: to,
    body,
    subject: "Hello",
    created_at: new Date(Date.now() - ago),
    seen: 0,
    message_view: 0,
    _syncRun: "test",
    ...extra,
  });
  const me = IDS.professional;
  await api.db.collection("messages").insertMany([
    message(1, IDS.claimed, me, IDS.owner, "Priya is searching", 30 * day, { subject: "Priya requested pricing at Fave Suites", message_view: 1 }),
    message(2, IDS.claimed, IDS.owner, me, "<p>Welcome <b>Priya</b></p><script>alert(1)</script><img src=x onerror=alert(2)>", 2 * day),
    message(3, IDS.claimed, IDS.owner, me, "Second answer", 2 * day - 60000),
    message(4, IDS.smm, me, IDS.owner, "2 < 3 & <script>", 3 * day, { message_view: 1 }),
    message(5, IDS.unclaimed, 999, 998, "somebody else's secret", day),
    message(6, IDS.disabled, IDS.owner, me, "hidden text", 10 * day, { tour_request: "no", subject: "SuiteFinder Tour Request", message_view: 1 }),
  ]);
});
after(() => api.stop());

const list = (cookie = pro) => api.call("/api/dashboard/inbox", { cookie });
const open = (id, cookie = pro) => api.call(`/api/dashboard/inbox/${id}/open`, { method: "POST", cookie });
const reply = (id, message, cookie = pro) => api.call(`/api/dashboard/inbox/${id}`, { body: { message }, cookie });

describe("access", () => {
  it("is only for the logged-in professional, from this website", async () => {
    assert.equal((await list("")).status, 401);
    assert.equal((await list(owner)).status, 403);
    assert.equal((await open(IDS.claimed, "")).status, 401);
    assert.equal((await reply(IDS.claimed, "x", owner)).status, 403);
    assert.equal((await api.call(`/api/dashboard/inbox/${IDS.claimed}`, { body: { message: "x" }, cookie: pro, origin: "http://evil.test" })).status, 403);
  });
});

describe("conversations", () => {
  it("lists own conversations, newest first, with unread counts", async () => {
    const { data } = await list();
    assert.deepEqual(data.threads.map((thread) => thread.locationId), [IDS.claimed, IDS.smm, IDS.disabled]);
    const [first] = data.threads;
    assert.equal(first.name, "Fave Suites");
    assert.equal(first.unread, 2);
    assert.equal(first.preview, "Second answer");
    assert.match(first.time, /,\s\d{1,2}:\d{2}\s[AP]M$/);
    assert.doesNotMatch(JSON.stringify(data), /secret/);
  });

  it("opens one with safe HTML, times and labels, and marks it read", async () => {
    const { status, data } = await open(IDS.claimed);
    assert.equal(status, 200);
    assert.deepEqual(data.messages.map((message) => message.mine), [true, false, false]);
    assert.equal(data.messages[0].trigger, "Offer Requested");
    assert.ok(data.messages[1].time);
    assert.equal(data.messages[2].time, "", "no time within ten minutes");
    assert.doesNotMatch(JSON.stringify(data), /<script|onerror|<img/);
    assert.match(data.messages[1].html, /<p>Welcome <b>Priya<\/b><\/p>/);
    assert.equal((await list()).data.threads[0].unread, 0);
    const stored = await api.db.collection("messages").findOne({ _id: 2 });
    assert.equal(stored.seen, 1);
    assert.equal(stored.appOwned, true);
  });

  it("shows typed text as text", async () => {
    assert.equal((await open(IDS.smm)).data.messages[0].html, "2 &lt; 3 &amp; &lt;script&gt;");
  });

  it("hides the text of a masked tour request", async () => {
    const [message] = (await open(IDS.disabled)).data.messages;
    assert.equal(message.html, "");
    assert.equal(message.trigger, "Tour Requested");
  });

  it("never shows other people's messages and refuses unknown locations", async () => {
    assert.deepEqual((await open(IDS.unclaimed)).data.messages, []);
    assert.equal((await open(999999)).status, 404);
    assert.equal((await open("abc")).status, 400);
    assert.equal((await open(IDS.claimed)).data.messages.length, 3);
  });
});

describe("reply", () => {
  it("needs a text", async () => {
    assert.equal((await reply(IDS.claimed, "  ")).data.message, "Please write the message");
  });

  it("sends it to the owner without using a credit", async () => {
    const result = await reply(IDS.claimed, " Thank you ");
    assert.equal(result.status, 200);
    assert.equal(result.data.messages.at(-1).html, "Thank you");
    assert.equal(result.data.messages.at(-1).mine, true);
    const stored = await api.db.collection("messages").findOne({ body: "Thank you" });
    assert.equal(stored.to_user_id, IDS.owner);
    assert.equal(stored.message_view, 0);
    assert.ok(stored._id > 1e9 && stored.appOwned);
    assert.equal(await api.db.collection("notifications").countDocuments({ to_user_id: IDS.owner, category: "Message" }), 1);
    assert.equal((await api.db.collection("appUserState").findOne({ _id: IDS.professional })).credits, undefined);
  });

  it("continues an old conversation of an unpublished location but starts none", async () => {
    await api.db.collection("locations").updateMany({ _id: { $in: [IDS.claimed, IDS.unclaimed] } }, { $set: { status: "draft" } });
    assert.equal((await reply(IDS.claimed, "still there?")).status, 200);
    assert.equal((await reply(IDS.unclaimed, "new")).status, 404);
  });
});
