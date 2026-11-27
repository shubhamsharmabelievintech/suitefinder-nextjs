import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { seed } from "../helpers/data.js";
import { newPassword, startApi } from "../helpers/setup.js";

let api;
let password;
before(async () => {
  api = await startApi("auth");
  ({ password } = await seed(api.db));
});
after(() => api.stop());

const login = (email, secret, options) => api.call("/api/auth/login", { body: { email, password: secret }, ...options });
const me = async (cookie) => (await api.call("/api/auth/me", { cookie })).data.user;

describe("login", () => {
  it("explains a wrong address or password, as the theme does", async () => {
    const unknown = await login("nobody@example.test", "x");
    assert.equal(unknown.status, 401);
    assert.equal(unknown.data.issueType, "email");
    const wrong = await login("pro@example.test", "wrong");
    assert.equal(wrong.data.issueType, "password");
    assert.equal(wrong.session, "");
    assert.equal((await login("", "")).status, 400);
  });

  it("logs in with a protected cookie and shows only public user data", async () => {
    const result = await login("PRO@example.test", password);
    assert.equal(result.status, 200);
    assert.match(result.setCookies.join("\n"), /sf_app_session=[^;]+; Path=\/; HttpOnly; SameSite=Lax/);
    const user = await me(result.session);
    assert.equal(user.firstName, "Priya");
    assert.equal(user.role, "professional");
    assert.deepEqual(Object.keys(user).sort(), ["firstName", "id", "lastName", "locations", "role"]);
    const stored = await api.db.collection("appSessions").find().toArray();
    assert.ok(!JSON.stringify(stored).includes(result.session.split("=")[1]), "only a fingerprint of the token is stored");
  });

  it("ends the session at logout", async () => {
    const { session } = await login("pro@example.test", password);
    const out = await api.call("/api/auth/logout", { method: "POST", cookie: session });
    assert.deepEqual(out.data, { ok: true });
    assert.match(out.setCookies.join("\n"), /sf_app_session=; [^\n]*Max-Age=0/);
    assert.equal(await me(session), null);
  });

  it("clears a cookie that no longer works", async () => {
    const result = await api.call("/api/auth/me", { cookie: "sf_app_session=invalid" });
    assert.equal(result.data.user, null);
    assert.match(result.setCookies.join(), /Max-Age=0/);
  });

  it("stops repeated wrong passwords", async () => {
    let last;
    for (let i = 0; i < 11; i++) last = await login("owner@example.test", "wrong", { from: "192.0.2.10" });
    assert.equal(last.status, 429);
    assert.equal((await login("owner@example.test", password, { from: "192.0.2.11" })).status, 200);
  });
});

describe("signup", () => {
  const phone = "5550102030";
  const email = "new@example.test";
  const secret = newPassword();
  const details = { firstName: "Signup", lastName: "Tester", phone, email, password: secret, trade: 50, market: "Philadelphia", zip: "19111" };
  const signup = (extra) => api.call("/api/auth/signup", { body: { ...details, ...extra } });
  let verificationId;
  let session;

  it("lists the trades", async () => {
    const { data } = await api.call("/api/auth/signup/options");
    assert.deepEqual(data.trades.map((trade) => trade.name), ["Barber", "Hair & Nails"]);
  });

  it("sends a code without returning it", async () => {
    assert.equal((await api.call("/api/auth/signup/otp", { body: { phone: "123" } })).status, 400);
    const result = await api.call("/api/auth/signup/otp", { body: { phone: "(555) 010-2030" } });
    verificationId = result.data.verificationId;
    assert.deepEqual(Object.keys(result.data), ["verificationId"]);
    assert.equal((await signup({ verificationId })).data.field, "otp");
  });

  it("accepts only the right code", async () => {
    const code = (await api.mail(phone)).text.match(/\d{4}/)[0];
    const wrong = code === "0000" ? "0001" : "0000";
    assert.equal((await api.call("/api/auth/signup/verify", { body: { verificationId, code: wrong } })).status, 400);
    assert.equal((await api.call("/api/auth/signup/verify", { body: { verificationId, code } })).status, 200);
  });

  it("checks every field", async () => {
    for (const [field, value] of [["firstName", "a"], ["lastName", ""], ["phone", "12"], ["email", "no"], ["password", "weak"]]) {
      assert.equal((await signup({ verificationId, [field]: value })).data.field, field);
    }
    assert.equal((await signup({ verificationId, phone: "5559999999" })).data.field, "otp");
    assert.equal((await signup({ verificationId, email: "PRO@example.test" })).data.message, "Email already exists!");
  });

  it("creates a professional and logs in; extra fields are ignored", async () => {
    const result = await signup({ verificationId, roles: ["administrator"], credits: 999 });
    assert.equal(result.status, 200);
    session = result.session;
    assert.equal((await me(session)).role, "professional");
    const user = await api.db.collection("users").findOne({ email });
    assert.ok(user._id > 1e9 && user.appOwned);
    assert.deepEqual(user.roles, ["professional"]);
    assert.equal(user.meta.credits, "20");
    const credential = await api.db.collection("userCredentials").findOne({ _id: user._id });
    assert.match(credential.hash, /^\$wp\$2/);
    assert.ok(!JSON.stringify([user, credential]).includes(secret));
    assert.equal((await signup({ verificationId, email: "second@example.test" })).data.field, "otp", "a code works once");
  });

  it("allows five tries per code", async () => {
    const { data } = await api.call("/api/auth/signup/otp", { body: { phone: "5550000001" } });
    const code = (await api.mail("5550000001")).text.match(/\d{4}/)[0];
    for (let i = 0; i < 5; i++) {
      await api.call("/api/auth/signup/verify", { body: { verificationId: data.verificationId, code: code === "1111" ? "2222" : "1111" } });
    }
    assert.equal((await api.call("/api/auth/signup/verify", { body: { verificationId: data.verificationId, code } })).status, 400);
  });

  it("limits code requests per visitor", async () => {
    let last;
    for (let i = 0; i < 11; i++) last = await api.call("/api/auth/signup/otp", { body: { phone: "5550000002" }, from: "192.0.2.20" });
    assert.equal(last.status, 429);
  });

  it("resets a forgotten password once", async () => {
    const unknown = await api.call("/api/auth/forgot", { body: { email: "nobody@example.test" } });
    const known = await api.call("/api/auth/forgot", { body: { email } });
    assert.deepEqual(known.data, unknown.data);
    assert.equal(await api.mail("nobody@example.test"), null);

    const link = new URL((await api.mail(email)).text.match(/http\S+/)[0]);
    assert.equal(link.origin, api.origin);
    const key = link.searchParams.get("key");
    assert.deepEqual((await api.call(`/api/auth/reset?key=${key}`)).data, { available: true, valid: true });

    const second = newPassword();
    assert.equal((await api.call("/api/auth/reset", { body: { key, password: "weak" } })).status, 400);
    assert.equal((await api.call("/api/auth/reset", { body: { key, password: second } })).status, 200);
    assert.equal((await api.call("/api/auth/reset", { body: { key, password: newPassword() } })).status, 400);
    assert.deepEqual((await api.call(`/api/auth/reset?key=${key}`)).data, { available: true, valid: false });
    assert.equal(await me(session), null, "old sessions end");
    assert.equal((await login(email, secret)).status, 401);
    assert.equal((await login(email, second)).status, 200);
  });
});

describe("with WordPress login", () => {
  it("hides the account routes", async () => {
    process.env.AUTH_SOURCE = "wordpress";
    try {
      assert.equal((await api.call("/api/auth/forgot", { body: { email: "pro@example.test" } })).status, 404);
      assert.deepEqual((await api.call("/api/auth/reset?key=x")).data, { available: false, valid: false });
      // WordPress cannot be reached in tests: the answer is a plain failure without details
      const result = await login("pro@example.test", password);
      assert.equal(result.status, 502);
      assert.equal(result.data.message, "Something went wrong!! Please try again!");
    } finally {
      process.env.AUTH_SOURCE = "mongodb";
    }
  });
});
