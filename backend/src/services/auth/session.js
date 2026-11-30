import { createHash, randomBytes } from "node:crypto";
import { collection, decode, metaText } from "../shared.js";
import { verifyPassword } from "./password.js";

// Login against the users copied from WordPress. "appSessions" belongs to this application; users and
// userCredentials are still owned by WordPress and are only read.

export const APP_SESSION_COOKIE = "sf_app_session";
const LIFETIME_MS = 2 * 24 * 60 * 60 * 1000; // like a WordPress login without "remember me"
const NO_SUBSCRIPTION = 28102022; // excluded by the theme's location dropdown

const hashOf = (value) => createHash("sha256").update(value).digest("hex");

let indexed;
async function sessions() {
  const store = await collection("appSessions");
  indexed ??= store.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch((error) => {
    indexed = null;
    throw error;
  });
  await indexed;
  return store;
}

/** { userId, hash } when the password is right, otherwise { issueType, message } (the WordPress wording). */
export async function checkLogin(email, password) {
  const user = await (await collection("users")).find({ email: email.toLowerCase() }).sort({ _id: 1 }).limit(1).next();
  if (!user) return { issueType: "email", message: "Email Address does not exist!" };
  const credential = await (await collection("userCredentials")).findOne({ _id: user._id });
  if (!(await verifyPassword(password, credential?.hash))) return { issueType: "password", message: "Password did not match!!" };
  return { userId: user._id, hash: credential.hash, appOwned: Boolean(credential.appOwned) };
}

/** Returns the token for the cookie; only its fingerprint is stored. */
export async function createSession({ userId, hash }) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await (await sessions()).insertOne({
    _id: hashOf(token),
    userId,
    passwordMark: hashOf(hash), // a changed password ends the session
    createdAt: new Date(now),
    expiresAt: new Date(now + LIFETIME_MS),
  });
  return token;
}

export async function deleteSession(token) {
  if (token) await (await sessions()).deleteOne({ _id: hashOf(token) });
}

/** Logs the user out everywhere. */
export async function deleteSessions(userId) {
  await (await sessions()).deleteMany({ userId });
}

/** Locations of a location owner (same query as the theme's multi location dropdown). */
async function ownLocations(userId) {
  const payments = await (await collection("payment"))
    .find({ user_id: userId, is_deleted: null, subscription_id: { $ne: NO_SUBSCRIPTION } }, { projection: { location_id: 1 } })
    .sort({ _id: 1 })
    .toArray();
  const ids = [...new Set(payments.map((row) => Number(row.location_id)).filter(Boolean))];
  if (!ids.length) return [];
  const docs = await (await collection("locations")).find({ _id: { $in: ids }, status: "publish" }, { projection: { title: 1, slug: 1 } }).toArray();
  return ids
    .map((id) => docs.find((doc) => doc._id === id))
    .filter(Boolean)
    .map((doc) => ({ id: doc._id, name: decode(doc.title), url: `/locations/${doc.slug}` }));
}

/** The logged-in user of a session token, or null. Returns only what the header needs. */
export async function sessionUser(token) {
  if (!token || token.length > 100) return null;
  const session = await (await sessions()).findOne({ _id: hashOf(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const [user, credential] = await Promise.all([
    (await collection("users")).findOne({ _id: session.userId }, { projection: { roles: 1, "meta.first_name": 1, "meta.last_name": 1, "meta.prof_completed": 1 } }),
    (await collection("userCredentials")).findOne({ _id: session.userId }),
  ]);
  if (!user || !credential || hashOf(credential.hash) !== session.passwordMark) return null;
  const role = user.roles?.[0] ?? "";
  return {
    id: user._id,
    firstName: decode(metaText(user.meta?.first_name)),
    lastName: decode(metaText(user.meta?.last_name)),
    role,
    // signed up with Google and the name and mobile number are still missing
    needsProfile: role === "professional" && metaText(user.meta?.prof_completed) === "no",
    locations: user.roles?.includes("location") ? await ownLocations(user._id) : [],
  };
}
