import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { expiring, findByEmail, fingerprint, testCode } from "../auth/account.js";
import { hashPassword } from "../auth/password.js";
import { send } from "../mail/mail.js";

// Steps one and two of location registration: the account details and the code sent to the e-mail address.
// Nothing is written to the user until a payment succeeded. Unlike the theme, the code is never sent to the browser,
// an existing account is only used after its owner entered the code, and no account is deleted.

export const CODE_LENGTH = 4;
const CODE_MINUTES = 10;
const REGISTRATION_HOURS = 2;
const MAX_TRIES = 5;
const CLOSED_ROLES = ["administrator", "brand"];

const store = () => expiring("registrations");
const live = (id) => ({ _id: fingerprint(id), expiresAt: { $gt: new Date() } });

/** Saves the details and sends the code. Returns the ID the browser keeps for the next steps. */
export async function startRegistration({ firstName, lastName, email, phone, password }) {
  const id = randomBytes(24).toString("base64url");
  const code = testCode(CODE_LENGTH) || String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");
  await (await store()).insertOne({
    _id: fingerprint(id),
    firstName,
    lastName,
    email: email.toLowerCase(),
    phone,
    passwordHash: await hashPassword(password),
    code: fingerprint(`${id}:${code}`),
    codeExpiresAt: new Date(Date.now() + CODE_MINUTES * 60000),
    tries: 0,
    verified: false,
    expiresAt: new Date(Date.now() + REGISTRATION_HOURS * 3600000),
  });
  await send({
    to: email.toLowerCase(),
    subject: "Verify your email - SuiteFinder",
    text: `Hi ${firstName},\n\nYour SuiteFinder verification code is ${code}. It is valid for ${CODE_MINUTES} minutes.`,
  });
  return id;
}

/** { ok }, { needsRoleChange } for a professional account, or { error }. Each code allows five tries. */
export async function verifyEmail(id, code) {
  const registrations = await store();
  const entry = await registrations.findOneAndUpdate(
    { ...live(id), codeExpiresAt: { $gt: new Date() }, tries: { $lt: MAX_TRIES } },
    { $inc: { tries: 1 } },
    { returnDocument: "after" },
  );
  if (!entry || !timingSafeEqual(Buffer.from(entry.code), Buffer.from(fingerprint(`${id}:${code}`)))) {
    return { error: "Incorrect PIN. Please check and enter it again." };
  }
  const user = await findByEmail(entry.email);
  if (user?.roles?.some((role) => CLOSED_ROLES.includes(role))) return { error: "This account cannot register a location. Please use another email address." };
  const needsRoleChange = Boolean(user?.roles?.includes("professional"));
  await registrations.updateOne({ _id: entry._id }, { $set: { verified: true, needsRoleChange } });
  return needsRoleChange ? { needsRoleChange: true } : { ok: true };
}

/** The professional agreed to turn the account into a location account (applied when the payment succeeds). */
export async function approveRoleChange(id) {
  const result = await (await store()).updateOne({ ...live(id), verified: true }, { $set: { needsRoleChange: false } });
  return result.matchedCount === 1;
}

/** A registration that may continue to payment, or null. */
export async function verifiedRegistration(id) {
  if (!id) return null;
  return (await store()).findOne({ ...live(id), verified: true, needsRoleChange: false });
}

export const registrationById = async (key) => (await store()).findOne({ _id: key });
