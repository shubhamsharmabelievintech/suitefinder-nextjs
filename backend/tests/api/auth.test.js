import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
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
    assert.deepEqual(Object.keys(user).sort(), ["firstName", "id", "lastName", "locations", "needsProfile", "role"]);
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

/** Answers in Google's place: the "code" is the description of the account that signed in. */
async function fakeGoogle() {
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk)).on("end", () => {
      const form = new URLSearchParams(body);
      const claims = { iss: "https://accounts.google.com", aud: form.get("client_id"), exp: Math.floor(Date.now() / 1000) + 600, email_verified: true, ...JSON.parse(Buffer.from(form.get("code"), "base64url")) };
      const ok = form.get("client_secret") === process.env.GOOGLE_CLIENT_SECRET;
      res.writeHead(ok ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(ok ? { id_token: `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x` } : { error: "invalid_client" }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.GOOGLE_TOKEN_URL = `http://127.0.0.1:${server.address().port}`;
  return server;
}

const account = (claims) => Buffer.from(JSON.stringify(claims)).toString("base64url");
const email = "new@example.test";
const newcomer = { sub: "g-1", email: "New@Example.test", given_name: "Nina", family_name: "Rao" };
let session;

/** Start, then come back from "Google" with this account. */
async function google(claims, { tamper } = {}) {
  const start = await api.call("/api/auth/google/start?market=Philadelphia&zip=19111");
  const to = new URL(start.headers.get("location"));
  const cookie = start.setCookies[0].split(";")[0];
  const state = to.searchParams.get("state");
  const back = await api.call(`/api/auth/google/callback?state=${tamper ?? state}&code=${account(claims)}`, { cookie });
  return { start, to, back, state, cookie, page: new URL(back.headers.get("location")) };
}

let server; // stands in for Google
after(() => {
  server?.closeAllConnections();
  server?.close();
});

describe("google sign-in", () => {

  it("says when it is not set up", async () => {
    assert.equal((await api.call("/api/auth/me")).data.social.google, false);
    const result = await api.call("/api/auth/google/start");
    assert.equal(result.headers.get("location"), `${api.origin}/auth/google-done?error=unavailable`);
  });

  it("sends the visitor to Google without the secret", async () => {
    Object.assign(process.env, { GOOGLE_CLIENT_ID: "test-client", GOOGLE_CLIENT_SECRET: newPassword() });
    server = await fakeGoogle();
    assert.equal((await api.call("/api/auth/me")).data.social.google, true);
    const { to, start } = await google({ ...newcomer, aud: "someone-else" });
    assert.equal(to.origin, "https://accounts.google.com");
    assert.equal(to.searchParams.get("redirect_uri"), `${api.origin}/api/auth/google/callback`);
    assert.ok(!to.toString().includes(process.env.GOOGLE_CLIENT_SECRET));
    assert.match(start.setCookies[0], /HttpOnly; SameSite=Lax/);
  });

  it("refuses answers that do not fit", async () => {
    for (const claims of [{ ...newcomer, aud: "someone-else" }, { ...newcomer, email_verified: false }, { ...newcomer, exp: 1 }, { ...newcomer, iss: "https://example.test" }]) {
      const { page, back } = await google(claims);
      assert.equal(page.searchParams.get("error"), "failed");
      assert.equal(back.session, "");
    }
    assert.equal((await google(newcomer, { tamper: "other" })).page.searchParams.get("error"), "expired");
    const first = await google({ ...newcomer, email_verified: false });
    const again = await api.call(`/api/auth/google/callback?state=${first.state}&code=${account(newcomer)}`, { cookie: first.cookie });
    assert.match(again.headers.get("location"), /error=expired/, "a state works once");
    assert.equal(await api.db.collection("users").countDocuments({ email }), 0);
  });

  it("creates a professional who still has to complete the profile", async () => {
    const { back, page } = await google({ ...newcomer, roles: ["administrator"] });
    assert.equal(page.search, "");
    session = back.session;
    const viewer = await me(session);
    assert.equal(viewer.role, "professional");
    assert.equal(viewer.needsProfile, true);
    const user = await api.db.collection("users").findOne({ email });
    assert.ok(user._id > 1e9 && user.appOwned);
    assert.equal(user.meta.market_name, "Philadelphia");
    assert.equal(user.meta.zipcode, "19111");
    assert.equal(user.meta.credits, "20");
    assert.equal((await login(email, "anything")).status, 401, "there is no password");
  });

  it("logs existing accounts in instead of creating a second one", async () => {
    assert.equal((await me((await google(newcomer)).back.session)).role, "professional");
    const existing = await google({ sub: "g-2", email: "pro@example.test" });
    assert.equal((await me(existing.back.session)).firstName, "Priya");
    assert.equal((await me(existing.back.session)).needsProfile, false);
    assert.equal((await google({ sub: "g-3", email })).page.searchParams.get("error"), "failed", "another Google account with the same address");
    assert.equal(await api.db.collection("users").countDocuments({ email }), 1);
    await api.db.collection("users").updateOne({ email: "owner@example.test" }, { $set: { roles: ["administrator"] } });
    assert.equal((await google({ sub: "g-4", email: "owner@example.test" })).page.searchParams.get("error"), "admin");
    await api.db.collection("users").updateOne({ email: "owner@example.test" }, { $set: { roles: ["location"] } });
  });
});

describe("complete your profile", () => {
  const details = { firstName: "Nina", lastName: "Rao", phone: "555-010-2030" };
  const code = (body, cookie = session) => api.call("/api/auth/profile/code", { body, cookie });
  const verify = (body, cookie = session) => api.call("/api/auth/profile/verify", { body, cookie });
  const sentTo = async (phone) => (await api.mail(phone)).text.match(/\d{4}/)[0];

  it("needs a logged-in professional and every field", async () => {
    assert.equal((await code(details, "")).status, 401);
    for (const [field, value] of [["firstName", "a"], ["lastName", ""], ["phone", "12"]]) {
      assert.equal((await code({ ...details, [field]: value })).data.field, field);
    }
  });

  it("saves the profile only with the right code, without returning it", async () => {
    const { data } = await code(details);
    assert.deepEqual(Object.keys(data).sort(), ["codeLength", "verificationId"]);
    const sent = await sentTo("5550102030");
    const wrong = sent === "0000" ? "0001" : "0000";
    assert.equal((await verify({ verificationId: data.verificationId, code: wrong })).status, 400);
    const other = (await google({ sub: "g-9", email: "other@example.test" })).back.session;
    assert.equal((await verify({ verificationId: data.verificationId, code: sent }, other)).status, 400, "another account");
    const again = await code({ ...details, phone: "5550102032" });
    assert.equal((await verify({ verificationId: again.data.verificationId, code: await sentTo("5550102032") })).status, 200);
    const user = await api.db.collection("users").findOne({ email });
    assert.equal(user.meta.phone_number, "5550102032");
    assert.equal(user.meta.otpVerified, "yes");
    assert.equal((await me(session)).needsProfile, false);
  });

  it("uses 1234 in test mode only", async () => {
    process.env.OTP_TEST_CODE = "1234";
    try {
      const { data } = await code({ ...details, phone: "5550102031" });
      assert.equal((await verify({ verificationId: data.verificationId, code: "1234" })).status, 200);
      process.env.MAIL_MODE = "other";
      assert.equal((await code({ ...details, phone: "5550102033" })).status, 502, "no mail service");
      const stored = await api.db.collection("otpCodes").findOne({ phone: "5550102033" });
      assert.ok(stored, "a code was made");
      assert.equal((await api.call("/api/auth/signup/verify", { body: { verificationId: "unknown", code: "1234" } })).status, 400);
    } finally {
      process.env.MAIL_MODE = "outbox";
      process.env.OTP_TEST_CODE = "";
    }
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
    assert.equal((await login(email, newPassword())).status, 401);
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
