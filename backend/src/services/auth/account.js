import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { hashPassword } from "./password.js";
import { send } from "../mail/mail.js";
import { collection, decode } from "../shared.js";

// Mobile verification, new accounts and password reset. Users created or changed here are marked "appOwned": the migration from WordPress leaves
// them untouched. New users get IDs from 1,000,000,000 upwards, far away from WordPress IDs.

const FIRST_ID = 1_000_000_000;
const OTP_MINUTES = 10;
const RESET_MINUTES = 60;
const MAX_TRIES = 5;
export const fingerprint = (value) => createHash("sha256").update(String(value)).digest("hex");

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The theme's rules: upper and lower case letter, number, symbol, eight characters or more. */
export const strongPassword = (value) =>
  value.length >= 8 && value.length <= 200 && value === value.trim() && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);

const ready = new Map();
/** Collections of this application whose old documents MongoDB removes by itself. */
export async function expiring(name) {
  const store = await collection(name);
  if (!ready.has(name)) ready.set(name, store.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => ready.delete(name)));
  await ready.get(name);
  return store;
}

export const findByEmail = async (email) => (await collection("users")).find({ email: email.toLowerCase() }).sort({ _id: 1 }).limit(1).next();

// ---- mobile verification ----

export const OTP_LENGTH = 4;

/** In test mode (nothing is sent) OTP_TEST_CODE, for example 1234, is the code of every phone number. */
export const testCode = (length) => {
  const code = process.env.OTP_TEST_CODE?.trim() ?? "";
  return process.env.MAIL_MODE === "outbox" && new RegExp(`^\\d{${length}}$`).test(code) ? code : "";
};

/** Sends a code to the phone number; "extra" is kept with it. */
export async function startVerification(phone, extra = {}) {
  const id = randomBytes(24).toString("base64url");
  const code = testCode(OTP_LENGTH) || String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
  await (await expiring("otpCodes")).insertOne({
    ...extra,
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

/** The confirmed entry that was started with these details, or null; the code is used up. */
export async function takeVerification(id, filter) {
  if (!id) return null;
  const codes = await expiring("otpCodes");
  return codes.findOneAndDelete({ ...filter, _id: fingerprint(id), verified: true, expiresAt: { $gt: new Date() } });
}

/** True once for a confirmed code of this phone number; the code is used up. */
export async function useVerification(id, phone) {
  if (!id) return false;
  const codes = await expiring("otpCodes");
  return Boolean(await codes.findOneAndDelete({ _id: fingerprint(id), phone, verified: true, expiresAt: { $gt: new Date() } }));
}

// ---- new accounts ----

let uniqueEmail;
async function nextUserId() {
  const counters = await collection("counters");
  const result = await counters.findOneAndUpdate({ _id: "users" }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  return FIRST_ID + result.value;
}

/** A new account; null when the address is taken. */
export async function createUser({ email, firstName, lastName, hash, role, meta }) {
  const address = email.toLowerCase();
  const users = await collection("users");
  uniqueEmail ??= users
    .createIndex({ email: 1 }, { name: "app_email_unique", unique: true, partialFilterExpression: { appOwned: true } })
    .catch(() => (uniqueEmail = null));
  await uniqueEmail;
  if (await findByEmail(address)) return null;

  const userId = await nextUserId();
  const credentials = await collection("userCredentials");
  await credentials.insertOne({ _id: userId, hash, appOwned: true });
  const user = {
    _id: userId,
    email: address,
    login: address,
    slug: `user-${userId}`,
    displayName: `${firstName} ${lastName}`.trim(),
    website: "",
    roles: [role],
    registeredAt: new Date(),
    terms: {},
    meta: { first_name: firstName, last_name: lastName, ...meta },
    appOwned: true,
  };
  try {
    await users.insertOne(user);
  } catch (error) {
    await credentials.deleteOne({ _id: userId });
    if (error.code === 11000) return null;
    throw error;
  }
  return user;
}

/** A new professional with the fields signupProfessional() stores in WordPress; null when the address is taken. */
export async function createProfessional({ email, firstName, lastName, hash, meta }) {
  const user = await createUser({ email, firstName, lastName, hash, role: "professional", meta: { credits: "20", ...meta } });
  if (user) await send({ to: user.email, subject: "Welcome to SuiteFinder", text: `Hi ${firstName},\n\nWelcome to SuiteFinder. Your professional account is ready.` });
  return user;
}

/** Name and mobile number of the signup popup, after the code was confirmed (signupOTPVerification). */
export async function completeProfile(userId, verificationId) {
  const entry = await takeVerification(verificationId, { userId });
  if (!entry) return false;
  const { firstName, lastName } = entry;
  await (await collection("users")).updateOne(
    { _id: userId },
    {
      $set: {
        displayName: `${firstName} ${lastName}`,
        "meta.first_name": firstName,
        "meta.last_name": lastName,
        "meta.phone_number": entry.phone,
        "meta.otpVerified": "yes",
        "meta.prof_completed": "yes",
        appOwned: true,
      },
    },
  );
  return true;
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
