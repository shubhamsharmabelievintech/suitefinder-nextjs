import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";
import { IDS, seed } from "../helpers/data.js";
import { newPassword, startApi } from "../helpers/setup.js";

let api;
let seeded;
let fake; // stands in for Stripe
const requests = [];
const intents = new Map();

/** The few Stripe calls the registration makes. */
async function fakeStripe() {
  let number = 0;
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk)).on("end", () => {
      const path = new URL(req.url, "http://x").pathname.replace("/v1/", "");
      const data = Object.fromEntries(new URLSearchParams(body));
      requests.push({ method: req.method, path, data, authorization: req.headers.authorization });
      const answer = (status, value) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(value));
      };
      number += 1;
      const intent = (customer) => {
        const made = { id: `pi_${number}`, client_secret: `pi_${number}_secret`, customer, status: "requires_confirmation", latest_charge: `ch_${number}` };
        intents.set(made.id, made);
        return made;
      };
      if (data.invoice_settings) return answer(200, {});
      if (path === "customers") return answer(200, { id: `cus_${number}` });
      if (path === "payment_methods/pm_declined/attach") return answer(402, { error: { type: "card_error", message: "Your card was declined." } });
      if (path.endsWith("/attach") || path.startsWith("customers/")) return answer(200, {});
      if (path === "products") return answer(200, { id: `prod_${number}` });
      if (path === "payment_intents") return answer(200, intent(data.customer));
      if (path === "subscriptions") return answer(200, { id: `sub_${number}`, latest_invoice: { id: `in_${number}`, payment_intent: intent(data.customer) } });
      if (req.method === "DELETE" || path.endsWith("/cancel")) return answer(200, {});
      const found = intents.get(path.replace("payment_intents/", ""));
      return found ? answer(200, found) : answer(404, { error: { message: "unknown" } });
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.STRIPE_API_URL = `http://127.0.0.1:${server.address().port}`;
  return server;
}

before(async () => {
  api = await startApi("register");
  seeded = await seed(api.db);
  await api.db.collection("plans").insertMany(
    [["smm", "19.99", "199.99"], ["sff", "49.99", "499.99"]].map(([name, monthly, annual], index) => ({
      _id: 900 + index,
      status: "publish",
      createdAt: new Date(),
      meta: { user_type: "Location", subscription_type: "new", subscription_name: name, subscription_price: monthly, subscription_annual_price: annual },
    })),
  );
  fake = await fakeStripe();
});
after(async () => {
  fake.closeAllConnections();
  fake.close();
  await api.stop();
});

const post = (path, body, cookie) => api.call(`/api/register/${path}`, { body, cookie });
const useKeys = () => Object.assign(process.env, { STRIPE_PUBLISHABLE_KEY: "pk_test_abc", STRIPE_SECRET_KEY: "sk_test_abc" });
const password = newPassword();
const details = (email) => ({ firstName: "Olive", lastName: "Owner", email, phone: "(555) 010-3000", password, smsConsent: true });
const billing = { name: "Olive Owner", address: "1 Main Street", city: "Testville", state: "PA", zip: "19111" };

/** Account details and the e-mail code: a registration that may pay. */
async function verified(email) {
  const { data } = await post("email-code", details(email));
  const code = (await api.mail(email)).text.match(/code is (\d{4})/)[1];
  const result = await post("email-verify", { registrationId: data.registrationId, code });
  return { id: data.registrationId, result };
}
const order = (registrationId, extra = {}) => ({ registrationId, locationId: IDS.unclaimed, plan: "standard", interval: "monthly", paymentMethodId: "pm_ok", billing, acceptTerms: true, ...extra });
const pay = (id) => {
  for (const intent of intents.values()) if (intent.client_secret === id) intent.status = "succeeded";
};

describe("location registration", () => {
  it("lists only locations nobody registered", async () => {
    const { data } = await api.call("/api/register/locations?q=chairs");
    assert.deepEqual(data.results.map((item) => item.title), ["Open Chairs"]);
    assert.deepEqual(Object.keys(data.results[0]).sort(), ["address", "city", "id", "market", "state", "title", "zip"]);
    assert.deepEqual((await api.call("/api/register/locations?q=fave")).data.results, [], "a claimed location");
    assert.equal((await api.call("/api/register/locations?q=19111")).data.results.length > 0, true);
    assert.deepEqual((await api.call("/api/register/locations?q=.*")).data.results, [], "the text is not a pattern");
    assert.equal((await api.call(`/api/register/locations?id=${IDS.claimed}`)).data.results.length, 0);
  });

  it("says when payment is not set up and refuses live keys in test mode", async () => {
    const first = (await api.call("/api/register/options")).data;
    assert.equal(first.payment.ready, false);
    assert.equal(first.plans.standard.monthly, 19.99);
    assert.equal((await post("checkout", order("x"))).status, 503);
    Object.assign(process.env, { STRIPE_PUBLISHABLE_KEY: "pk_live_abc", STRIPE_SECRET_KEY: "sk_live_abc" });
    assert.equal((await api.call("/api/register/options")).data.payment.ready, false);
    useKeys();
    const { data } = await api.call("/api/register/options");
    assert.deepEqual(data.payment, { ready: true, publishableKey: "pk_test_abc" });
    assert.ok(!JSON.stringify(data).includes("sk_test"));
  });

  it("checks the account details and never returns the code", async () => {
    for (const [field, value] of [["firstName", ""], ["email", "x"], ["phone", "1"], ["password", "weak"], ["smsConsent", false]]) {
      assert.equal((await post("email-code", { ...details("a@example.test"), [field]: value })).data.field, field);
    }
    const { data } = await post("email-code", details("a@example.test"));
    assert.deepEqual(Object.keys(data).sort(), ["codeLength", "registrationId"]);
    const wrong = await post("email-verify", { registrationId: data.registrationId, code: "abcd" });
    assert.equal(wrong.status, 400);
    assert.deepEqual(Object.keys(wrong.data).sort(), ["field", "message"]);
    assert.equal((await post("checkout", order(data.registrationId))).status, 401, "not verified");
    assert.equal(await api.db.collection("users").countDocuments({ email: "a@example.test" }), 0);
  });

  it("claims the location only after the payment succeeded", async () => {
    const { id } = await verified("olive@example.test");
    requests.length = 0;
    const started = await post("checkout", order(id));
    assert.equal(started.status, 200);
    const subscription = requests.find((item) => item.path === "subscriptions").data;
    assert.equal(subscription["items[0][price_data][unit_amount]"], "1999");
    assert.equal(subscription["items[0][price_data][recurring][interval]"], "month");
    assert.equal(requests[0].authorization, "Bearer sk_test_abc");

    const early = await post("confirm", { claimId: started.data.claimId });
    assert.equal(early.status, 400);
    assert.equal(await api.db.collection("users").countDocuments({ email: "olive@example.test" }), 0);

    const rival = await verified("rival@example.test");
    assert.equal((await post("checkout", order(rival.id))).data.field, "location", "reserved");

    pay(started.data.clientSecret);
    const done = await post("confirm", { claimId: started.data.claimId });
    assert.equal(done.status, 200);
    assert.equal(done.data.locationUrl, "/locations/open-chairs");
    const user = await api.db.collection("users").findOne({ email: "olive@example.test" });
    assert.deepEqual(user.roles, ["location"]);
    const location = await api.db.collection("locations").findOne({ _id: IDS.unclaimed });
    assert.equal(location.meta.user_claim_id, String(user._id));
    assert.equal(location.meta.subscription_name, "smm");
    assert.ok(location.appOwned);
    const payment = await api.db.collection("payment").findOne({ location_id: IDS.unclaimed });
    assert.equal(payment.payment_status, "Successfull");
    assert.equal(payment.payment_amount, 19.99);
    const me = (await api.call("/api/auth/me", { cookie: done.session })).data.user;
    assert.deepEqual(me.locations.map((item) => item.name), ["Open Chairs"]);
    assert.equal((await api.call("/api/auth/login", { body: { email: "olive@example.test", password } })).status, 200);
    assert.equal((await post("confirm", { claimId: started.data.claimId })).status, 400, "once only");
    assert.deepEqual((await api.call("/api/register/locations?q=chairs")).data.results, []);
    assert.equal((await post("checkout", order(rival.id))).data.field, "location");
  });

  it("releases the location when the card is refused", async () => {
    const { id } = await verified("dana@example.test");
    const location = { locationId: IDS.disabled };
    await api.db.collection("locations").updateOne({ _id: IDS.disabled }, { $unset: { "meta.user_claim_id": "" } });
    const declined = await post("checkout", order(id, { ...location, plan: "free", paymentMethodId: "pm_declined" }));
    assert.equal(declined.data.message, "Your card was declined.");
    assert.equal(await api.db.collection("registrationClaims").countDocuments(), 0);
    requests.length = 0;
    const started = await post("checkout", order(id, { ...location, plan: "free" }));
    assert.equal(requests.find((item) => item.path === "payment_intents").data.amount, "100");
    pay(started.data.clientSecret);
    assert.equal((await post("confirm", { claimId: started.data.claimId })).status, 200);
    assert.equal((await api.db.collection("locations").findOne({ _id: IDS.disabled })).meta.subscription_name, "Free");
  });

  it("asks a professional before changing the account, and keeps the password", async () => {
    const { id, result } = await verified("pro@example.test");
    assert.deepEqual(result.data, { needsRoleChange: true });
    await api.db.collection("locations").updateOne({ _id: IDS.hidden }, { $unset: { "meta.user_claim_id": "", "meta.hide_status": "" } });
    const free = { locationId: IDS.hidden, plan: "fave", interval: "annually" };
    assert.equal((await post("checkout", order(id, free))).status, 401);
    assert.equal((await post("change-role", { registrationId: id })).status, 200);
    const started = await post("checkout", order(id, free));
    pay(started.data.clientSecret);
    assert.equal((await post("confirm", { claimId: started.data.claimId })).status, 200);
    assert.deepEqual((await api.db.collection("users").findOne({ _id: IDS.professional })).roles, ["location"]);
    assert.equal((await api.call("/api/auth/login", { body: { email: "pro@example.test", password: seeded.password } })).status, 200);
    assert.equal((await api.call("/api/auth/login", { body: { email: "pro@example.test", password } })).status, 401);
  });
});
