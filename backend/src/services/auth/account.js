import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { hashPassword } from "./password.js";
import { send } from "../mail/mail.js";
import { collection, decode } from "../shared.js";

// Signup and password reset. Users created or changed here are marked "appOwned": the migration from WordPress leaves
// them untouched. New users get IDs from 1,000,000,000 upwards, far away from WordPress IDs.

const FIRST_ID = 1_000_000_000;
const OTP_MINUTES = 10;
const RESET_MINUTES = 60;
const MAX_TRIES = 5;
const fingerprint = (value) => createHash("sha256").update(String(value)).digest("hex");

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The theme's rules: upper and lower case letter, number, symbol, eight characters or more. */
export const strongPassword = (value) =>
  value.length >= 8 && value.length <= 200 && value === value.trim() && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);

const ready = new Map();
/** Collections of this application whose old documents MongoDB removes by itself. */
async function expiring(name) {
  const store = await collection(name);
  if (!ready.has(name)) ready.set(name, store.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => ready.delete(name)));
  await ready.get(name);
  return store;
}

const findByEmail = async (email) => (await collection("users")).find({ email: email.toLowerCase() }).sort({ _id: 1 }).limit(1).next();

// ---- mobile verification ----

export async function startVerification(phone) {
  const id = randomBytes(24).toString("base64url");
  const code = String(randomInt(0, 10000)).padStart(4, "0");
  await (await expiring("otpCodes")).insertOne({
    _id: fingerprint(id),
    phone,
    code: fingerprint(`${id}:${code}`),
    tries: 0,
    verified: false,
    expiresAt: new Date(Date.now() + OTP_MINUTES * 60000),
  });
  await send({ channel: "sms", to: phone, subject: "SuiteFinder verification", text: `Your SuiteFinder verification code is ${code}.` });
  return id;
}

export async function confirmCode(id, code) {
  const store = await expiring("otpCodes");
  // every attempt counts, also when several arrive at once
  const entry = await store.findOneAndUpdate(
    { _id: fingerprint(id), expiresAt: { $gt: new Date() }, tries: { $lt: MAX_TRIES } },
    { $inc: { tries: 1 } },
    { returnDocument: "after" },
  );
  if (!entry) return false;
  if (!timingSafeEqual(Buffer.from(entry.code), Buffer.from(fingerprint(`${id}:${code}`)))) return false;
  await store.updateOne({ _id: entry._id }, { $set: { verified: true } });
  return true;
}

/** True once for a confirmed code of this phone number; the code is used up. */
export async function useVerification(id, phone) {
  if (!id) return false;
  const codes = await expiring("otpCodes");
  return Boolean(await codes.findOneAndDelete({ _id: fingerprint(id), phone, verified: true, expiresAt: { $gt: new Date() } }));
}

// ---- signup ----

export async function signupOptions() {
  const terms = await (await collection("terms")).find({ taxonomy: "primary_trade" }).sort({ name: 1 }).toArray();
  return { trades: terms.map((term) => ({ id: term.termId, name: decode(term.name) })) };
}

let uniqueEmail;
async function nextUserId() {
  const counters = await collection("counters");
  const result = await counters.findOneAndUpdate({ _id: "users" }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  return FIRST_ID + result.value;
}

/** { userId, hash } of the new professional, or { error, field }. */
export async function registerProfessional({ firstName, lastName, phone, email, password, trade, verificationId, market, zip }) {
  const codes = await expiring("otpCodes");
  const verified = () => ({ _id: fingerprint(verificationId), phone, verified: true, expiresAt: { $gt: new Date() } });
  const verifyAgain = { error: "Please verify your mobile number again.", field: "otp" };
  if (!(await codes.findOne(verified()))) return verifyAgain;

  const address = email.toLowerCase();
  const users = await collection("users");
  uniqueEmail ??= users
    .createIndex({ email: 1 }, { name: "app_email_unique", unique: true, partialFilterExpression: { appOwned: true } })
    .catch(() => (uniqueEmail = null));
  await uniqueEmail;
  if (await findByEmail(address)) return { error: "Email already exists!", field: "email" };

  // the verification is used up by exactly one signup
  if (!(await codes.findOneAndDelete(verified()))) return verifyAgain;
  const term = trade && (await (await collection("terms")).findOne({ taxonomy: "primary_trade", termId: trade }));
  const hash = await hashPassword(password);
  const userId = await nextUserId();
  const credentials = await collection("userCredentials");
  await credentials.insertOne({ _id: userId, hash, appOwned: true });
  try {
    await users.insertOne({
      _id: userId,
      email: address,
      login: address,
      slug: `user-${userId}`,
      displayName: `${firstName} ${lastName}`,
      website: "",
      roles: ["professional"],
      registeredAt: new Date(),
      terms: term ? { primary_trade: [{ termId: term.termId, name: term.name, slug: term.slug }] } : {},
      // the same fields signupProfessional() stores in WordPress
      meta: {
        first_name: firstName,
        last_name: lastName,
        phone_number: phone,
        registration_method: "default",
        first_time_logged_in: "yes",
        prof_completed: "yes",
        otpVerified: "yes",
        requestOfferCompleted: "no",
        credits: "20",
        market_name: market,
        zipcode: zip,
        ...(term ? { primary_trade: term.name } : {}),
      },
      appOwned: true,
    });
  } catch (error) {
    await credentials.deleteOne({ _id: userId });
    if (error.code === 11000) return { error: "Email already exists!", field: "email" };
    throw error;
  }
  await send({ to: address, subject: "Welcome to SuiteFinder", text: `Hi ${firstName},\n\nWelcome to SuiteFinder. Your professional account is ready.` });
  return { userId, hash };
}

// ---- password reset ----

/** Sends a link when the address belongs to an account; the caller answers the same either way. */
export async function requestPasswordReset(email) {
  const user = await findByEmail(email);
  if (!user) return;
  const token = randomBytes(32).toString("base64url");
  const store = await expiring("passwordResets");
  await store.deleteMany({ userId: user._id }); // only the newest link works
  await store.insertOne({ _id: fingerprint(token), userId: user._id, expiresAt: new Date(Date.now() + RESET_MINUTES * 60000) });
  // never built from the request, so a forged Host header cannot point the link elsewhere
  const link = `${(process.env.SITE_URL || "").replace(/\/$/, "")}/reset-password?key=${token}`;
  await send({ to: user.email, subject: "Reset your SuiteFinder password", text: `Open this link to choose a new password (valid for one hour):\n${link}\n\nIf you did not ask for this, ignore this message.` });
}

export async function validResetKey(token) {
  return Boolean(await (await expiring("passwordResets")).findOne({ _id: fingerprint(token), expiresAt: { $gt: new Date() } }));
}

export async function resetPassword(token, password) {
  const hash = await hashPassword(password);
  const entry = await (await expiring("passwordResets")).findOneAndDelete({ _id: fingerprint(token), expiresAt: { $gt: new Date() } });
  if (!entry) return false;
  await (await collection("userCredentials")).updateOne(
    { _id: entry.userId },
    { $set: { hash, appOwned: true, changedAt: new Date() }, $unset: { _syncRun: "" } },
    { upsert: true },
  );
  await (await collection("appSessions")).deleteMany({ userId: entry.userId }); // log out everywhere
  return true;
}
