import { randomBytes } from "node:crypto";
import { createProfessional, expiring, findByEmail, fingerprint } from "./account.js";
import { collection, metaText } from "../shared.js";

// "Continue with Google" (OAuth 2, authorization code). Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the
// settings; the secret stays on the server. Google is asked directly (over HTTPS) who signed in.

const AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const STATE_MINUTES = 10;

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());

/** The address to register in the Google console ("Authorized redirect URIs"). */
export const redirectUri = () => `${(process.env.SITE_URL || "").replace(/\/$/, "")}/api/auth/google/callback`;

/** Tests answer in Google's place. */
const tokenUrl = () => (process.env.NODE_ENV === "test" && process.env.GOOGLE_TOKEN_URL) || TOKEN;

/** Where to send the visitor, and the value the browser keeps in a cookie until Google sends it back. */
export async function startGoogle({ market, zip }) {
  const state = randomBytes(24).toString("base64url");
  await (await expiring("oauthStates")).insertOne({ _id: fingerprint(state), market, zip, expiresAt: new Date(Date.now() + STATE_MINUTES * 60000) });
  const url = new URL(AUTHORIZE);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID.trim(),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return { state, url: url.toString() };
}

/** The claims of the signed-in Google account, or null. */
async function googleAccount(code) {
  const response = await fetch(tokenUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID.trim(),
      client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.id_token !== "string") {
    console.error("[google] token request refused:", response.status, data.error ?? "");
    return null;
  }
  // the token comes straight from Google over HTTPS, so its content is read without checking the signature again
  let claims;
  try {
    claims = JSON.parse(Buffer.from(data.id_token.split(".")[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const valid =
    ["https://accounts.google.com", "accounts.google.com"].includes(claims.iss) &&
    claims.aud === process.env.GOOGLE_CLIENT_ID.trim() &&
    claims.exp * 1000 > Date.now() &&
    typeof claims.sub === "string" &&
    typeof claims.email === "string" &&
    [true, "true"].includes(claims.email_verified);
  return valid ? claims : null;
}

const clean = (value, fallback = "") => String(value ?? "").replace(/[<>]/g, "").trim().slice(0, 60) || fallback;

/**
 * Finishes the sign-in: { userId, hash } of the account (an existing one with this address, otherwise a new
 * professional), or { error }. Each state works once.
 */
export async function finishGoogle({ state, code }) {
  const entry = await (await expiring("oauthStates")).findOneAndDelete({ _id: fingerprint(state), expiresAt: { $gt: new Date() } });
  if (!entry) return { error: "expired" };
  const claims = await googleAccount(code);
  if (!claims) return { error: "failed" };

  const email = claims.email.toLowerCase();
  let user = await findByEmail(email);
  if (user?.roles?.includes("administrator")) return { error: "admin" }; // administrators use their password
  if (!user) {
    user = await createProfessional({
      email,
      firstName: clean(claims.given_name, clean(claims.name, email.split("@")[0])),
      lastName: clean(claims.family_name),
      // no password: the account is opened with Google (a password can be set with "forgot password")
      hash: `google:${randomBytes(32).toString("base64url")}`,
      meta: {
        registration_method: "google",
        first_time_logged_in: "yes",
        prof_completed: "no", // the signup popup asks for name and mobile number next
        otpVerified: "no",
        requestOfferCompleted: "no",
        market_name: entry.market,
        zipcode: entry.zip,
        google_id: claims.sub,
      },
    });
    if (!user) user = await findByEmail(email); // created by a second request at the same moment
    else console.log("[google] new professional account", user._id);
  }
  if (!user || (user.meta?.google_id && metaText(user.meta.google_id) !== claims.sub && user.appOwned)) return { error: "failed" };
  const credential = await (await collection("userCredentials")).findOne({ _id: user._id });
  if (!credential) return { error: "failed" };
  return { userId: user._id, hash: credential.hash };
}
