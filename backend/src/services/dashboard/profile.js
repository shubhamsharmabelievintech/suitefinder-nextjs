import { useVerification } from "../auth/account.js";
import { collection, decode, metaText } from "../shared.js";

// "Profile" tab of the professional dashboard: specialty, name and phone number, and account deactivation.

const digits = (value) => String(value ?? "").replace(/\D/g, "").slice(-10);

const trades = async () => (await collection("terms")).find({ taxonomy: "primary_trade" }).sort({ name: 1 }).toArray();

/** The chosen specialty: the value saved on the profile, otherwise the one given at signup in WordPress. */
function chosenTrade(user, terms) {
  const saved = decode(metaText(user.meta?.primary_trade)).toLowerCase();
  const found = saved && terms.find((term) => term.slug === saved || decode(term.name).toLowerCase() === saved);
  return found?.termId ?? user.terms?.primary_trade?.[0]?.termId ?? 0;
}

export async function readProfile(userId) {
  const user = await (await collection("users")).findOne({ _id: userId });
  if (!user) return null;
  const terms = await trades();
  return {
    firstName: decode(metaText(user.meta?.first_name)),
    lastName: decode(metaText(user.meta?.last_name)),
    email: user.email,
    phone: digits(metaText(user.meta?.phone_number)),
    trade: chosenTrade(user, terms),
    trades: terms.map((term) => ({ id: term.termId, name: decode(term.name) })),
  };
}

/**
 * Saves the profile. A new phone number needs a confirmed verification code. The user record then belongs to this
 * application ("appOwned"), so `npm run migrate` no longer replaces it with the WordPress one.
 * Returns {} or { error, field }.
 */
export async function updateProfile(userId, { firstName, lastName, phone, trade, verificationId }) {
  const users = await collection("users");
  const user = await users.findOne({ _id: userId });
  const changes = { "meta.first_name": firstName, "meta.last_name": lastName, displayName: `${firstName} ${lastName}`, appOwned: true };
  if (trade) {
    const term = (await trades()).find((item) => item.termId === trade);
    if (!term) return { error: "Please select your specialty.", field: "trade" };
    changes["meta.primary_trade"] = decode(term.name);
    changes["terms.primary_trade"] = [{ termId: term.termId, name: term.name, slug: term.slug }];
  }
  if (phone && phone !== digits(metaText(user.meta?.phone_number))) {
    if (!(await useVerification(verificationId, phone))) return { error: "Please verify your mobile number.", field: "otp" };
    changes["meta.phone_number"] = phone;
    changes["meta.otpVerified"] = "yes";
  }
  await users.updateOne({ _id: userId }, { $set: changes });
  return {};
}

const setDeactivated = async (userId, value) =>
  (await collection("appUserState")).updateOne({ _id: userId }, { $set: { deactivated: value } }, { upsert: true });

export const deactivate = (userId) => setDeactivated(userId, "yes");

/** Logging in again activates a deactivated account, as on WordPress. */
export async function reactivate(userId) {
  const state = await (await collection("appUserState")).findOne({ _id: userId });
  const user = await (await collection("users")).findOne({ _id: userId }, { projection: { "meta.deactivated": 1 } });
  if ((state?.deactivated ?? metaText(user?.meta?.deactivated)) === "yes") await setDeactivated(userId, "no");
}
