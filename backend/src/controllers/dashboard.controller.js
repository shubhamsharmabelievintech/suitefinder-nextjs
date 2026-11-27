import { startVerification } from "../services/auth/account.js";
import { APP_SESSION_COOKIE, deleteSessions } from "../services/auth/session.js";
import { listThreads, readThread, sendReply } from "../services/dashboard/inbox.js";
import { CHOICES, readPreferences, savePreferences } from "../services/dashboard/preferences.js";
import { deactivate, readProfile, updateProfile } from "../services/dashboard/profile.js";
import { listSalons } from "../services/dashboard/salons.js";
import { listSaved, unfollow } from "../services/dashboard/saved.js";
import { sessionCookie, setCookies } from "../utils/cookies.js";
import { HttpError } from "../utils/errors.js";
import { query, text } from "../utils/request.js";

// Every route here runs after requireProfessional, so req.viewer is the logged-in professional.

export async function profile(req, res) {
  return res.json(await readProfile(req.viewer.id));
}

/** Sends the verification code for a new phone number. */
export async function phoneCode(req, res) {
  const phone = text(req.body.phone, 20).replace(/\D/g, "");
  if (phone.length !== 10) throw new HttpError(400, { field: "phone", message: "Please enter a valid phone number." });
  return res.json({ verificationId: await startVerification(phone) });
}

export async function saveProfile(req, res) {
  const body = req.body;
  const details = {
    firstName: text(body.firstName, 60),
    lastName: text(body.lastName, 60),
    phone: text(body.phone, 20).replace(/\D/g, ""),
    trade: Number.isInteger(body.trade) ? body.trade : 0,
    verificationId: text(body.verificationId, 100),
  };
  const invalid = (field, message) => {
    throw new HttpError(400, { field, message });
  };
  if (!details.firstName) invalid("firstName", "This field is required");
  if (!details.lastName) invalid("lastName", "This field is required");
  if (details.phone && details.phone.length !== 10) invalid("phone", "Please enter a valid phone number.");
  const result = await updateProfile(req.viewer.id, details);
  if (result.error) invalid(result.field, result.error);
  return res.json(await readProfile(req.viewer.id));
}

/** Deactivates the account and logs out everywhere. */
export async function deactivateAccount(req, res) {
  await deactivate(req.viewer.id);
  await deleteSessions(req.viewer.id);
  setCookies(res, [sessionCookie(""), sessionCookie("", APP_SESSION_COOKIE)]);
  return res.json({ ok: true });
}

export const inbox = async (req, res) => res.json({ threads: await listThreads(req.viewer.id) });

function threadId(value) {
  if (!/^\d{1,10}$/.test(value)) throw new HttpError(400, { message: "Invalid location" });
  return Number(value);
}

const NOT_FOUND = { message: "This conversation is not available." };

export async function thread(req, res) {
  const data = await readThread(req.viewer.id, threadId(req.params.locationId));
  if (!data) throw new HttpError(404, NOT_FOUND);
  return res.json(data);
}

/** A reply in a conversation; answers with the conversation. */
export async function reply(req, res) {
  const id = threadId(req.params.locationId);
  const message = text(req.body.message, 5000);
  if (!message) throw new HttpError(400, { message: "Please write the message" });
  if (!(await sendReply(req.viewer, id, message))) throw new HttpError(404, NOT_FOUND);
  return res.json(await readThread(req.viewer.id, id));
}

export const salons = async (req, res) => res.json(await listSalons(req.viewer));

export const preferences = async (req, res) => res.json(await readPreferences(req.viewer.id));

export async function updatePreferences(req, res) {
  const { marketing, account } = req.body;
  if (!CHOICES.marketing.includes(marketing) || !CHOICES.account.includes(account)) {
    throw new HttpError(400, { message: "Please choose how you would like to be reached." });
  }
  await savePreferences(req.viewer.id, { marketing, account });
  return res.json(await readPreferences(req.viewer.id));
}

export async function saved(req, res) {
  const offset = Math.min(Math.max(parseInt(query(req, "offset", 6), 10) || 0, 0), 100000);
  return res.json(await listSaved(req.viewer.id, offset));
}

export async function removeSaved(req, res) {
  const id = req.body.locationId;
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, { message: "Invalid location" });
  await unfollow(req.viewer.id, id);
  return res.json({ ok: true });
}
