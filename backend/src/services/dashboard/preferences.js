import { collection, metaText } from "../shared.js";

// "Preferences" tab: how the professional wants to be reached (managePreference in the theme; Brevo is not connected).
// The choice is kept in "appUserState", so the copied user is not changed.

export const CHOICES = { marketing: ["email", "none"], account: ["sms", "email", "both", "none"] };
const DEFAULTS = { marketing: "email", account: "both" };
const META = { marketing: "mr_noti_pref", account: "acc_noti_pref" };

export async function readPreferences(userId) {
  const state = await (await collection("appUserState")).findOne({ _id: userId });
  const user = await (await collection("users")).findOne({ _id: userId }, { projection: { "meta.mr_noti_pref": 1, "meta.acc_noti_pref": 1 } });
  return Object.fromEntries(
    Object.keys(CHOICES).map((name) => {
      const value = state?.preferences?.[name] ?? metaText(user?.meta?.[META[name]]);
      return [name, CHOICES[name].includes(value) ? value : DEFAULTS[name]];
    }),
  );
}

export async function savePreferences(userId, preferences) {
  await (await collection("appUserState")).updateOne({ _id: userId }, { $set: { preferences } }, { upsert: true });
}
