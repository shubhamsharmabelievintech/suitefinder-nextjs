import { isMongoAuth } from "../config/data-source.js";
import { clearAttempts, recordAttempt, tooManyAttempts, visitorAddress } from "../middleware/rate-limit.js";
import { completeProfile, confirmCode, EMAIL, OTP_LENGTH, requestPasswordReset, resetPassword, startVerification, strongPassword, validResetKey } from "../services/auth/account.js";
import { finishGoogle, googleConfigured, startGoogle } from "../services/auth/google.js";
import { APP_SESSION_COOKIE, checkLogin, createSession, deleteSession, sessionUser } from "../services/auth/session.js";
import { isSessionValue, loggedInPair, SESSION_COOKIE, wordpressLogin, wordpressLogout, wordpressMe } from "../services/auth/wordpress.js";
import { reactivate } from "../services/dashboard/profile.js";
import { sessionCookie, setCookies } from "../utils/cookies.js";
import { HttpError } from "../utils/errors.js";
import { query, readCookie, text } from "../utils/request.js";

const GENERIC = "Something went wrong!! Please try again!";
const SUCCESS = "Login successful, redirecting...";

function refuseLogin(key, issueType, message) {
  recordAttempt(key);
  throw new HttpError(401, { status: "error", issueType: issueType || "", message: message || GENERIC });
}

/** Checks the password with WordPress. WordPress's own cookies go to the browser too, so its pages are logged in as well. */
async function throughWordPress(email, password) {
  const { result, cookies } = await wordpressLogin(email, password);
  if (result.status !== "success") return { result };
  const session = loggedInPair(cookies);
  if (!session) throw new Error("WordPress did not return a login cookie");
  return { result, cookies: [...cookies, sessionCookie(session)] };
}

async function mongoLogin(res, key, email, password) {
  const login = await checkLogin(email, password);
  if (!login.userId) return refuseLogin(key, login.issueType, login.message);

  // The dashboards are still WordPress pages. Until they are rebuilt, WordPress also gets the login; because it still
  // owns the passwords, its refusal counts. If it cannot be reached, the MongoDB login works on its own.
  let wordpressCookies = [sessionCookie("")];
  // (not for accounts created, or passwords changed, in this application)
  if (!login.appOwned && process.env.AUTH_WORDPRESS_BRIDGE !== "false") {
    try {
      const bridge = await throughWordPress(email, password);
      if (!bridge.cookies) return refuseLogin(key, bridge.result.issueType, bridge.result.message);
      wordpressCookies = bridge.cookies;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      console.error("[login] WordPress login skipped:", error.message);
    }
  }

  const token = await createSession(login);
  await reactivate(login.userId);
  clearAttempts(key);
  setCookies(res, [...wordpressCookies, sessionCookie(token, APP_SESSION_COOKIE)]);
  return res.json({ status: "success", message: SUCCESS });
}

async function wordpressOnly(res, key, email, password) {
  const { result, cookies } = await throughWordPress(email, password);
  if (!cookies) return refuseLogin(key, result.issueType, result.message);
  clearAttempts(key);
  setCookies(res, cookies);
  return res.json({ status: "success", message: result.message });
}

export async function login(req, res) {
  const email = typeof req.body.email === "string" ? req.body.email.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!email || !password || email.length > 200 || password.length > 500) {
    throw new HttpError(400, { status: "error", issueType: "", message: GENERIC });
  }
  const key = `${visitorAddress(req)}|${email.toLowerCase()}`;
  if (tooManyAttempts(key)) {
    throw new HttpError(429, { status: "error", issueType: "password", message: "Too many attempts. Please try again in a few minutes." });
  }
  return (isMongoAuth() ? mongoLogin : wordpressOnly)(res, key, email, password);
}

export async function logout(req, res) {
  const stored = readCookie(req, SESSION_COOKIE);
  const cleared = [sessionCookie("")];
  if (isMongoAuth()) {
    await deleteSession(readCookie(req, APP_SESSION_COOKIE)); // an error answers 502 { ok: false }
    cleared.push(sessionCookie("", APP_SESSION_COOKIE));
  }
  let wordpressCookies = [];
  if (isSessionValue(stored)) {
    try {
      wordpressCookies = await wordpressLogout(stored);
    } catch (error) {
      // with MongoDB login the visitor is logged out here even when WordPress is down
      if (!isMongoAuth()) throw error;
      console.error("[logout]", error.message);
    }
  }
  setCookies(res, [...wordpressCookies, ...cleared]);
  return res.json({ ok: true });
}

export async function me(req, res) {
  if (isMongoAuth()) {
    const token = readCookie(req, APP_SESSION_COOKIE);
    const user = await sessionUser(token);
    if (token && !user) setCookies(res, [sessionCookie("", APP_SESSION_COOKIE)]);
    return res.json({ user, social: { google: googleConfigured() } });
  }
  const stored = readCookie(req, SESSION_COOKIE);
  const data = await wordpressMe(isSessionValue(stored) ? stored : null);
  // an expired or logged-out WordPress session removes ours
  if (stored && !data.user) setCookies(res, [sessionCookie("")]);
  return res.json({ user: data.user, social: data.social });
}

const STATE_COOKIE = "sf_google_state";

/** The page of the website that closes the Google window, with the reason when it did not work. */
const googleDone = (res, error) => res.redirect(302, `${(process.env.SITE_URL || "").replace(/\/$/, "")}/auth/google-done${error ? `?error=${error}` : ""}`);

/** Sends the visitor to Google. */
export async function googleStart(req, res) {
  if (!isMongoAuth() || !googleConfigured()) return googleDone(res, "unavailable");
  const { state, url } = await startGoogle({ market: query(req, "market", 100).trim(), zip: query(req, "zip", 10).replace(/\D/g, "") });
  setCookies(res, [sessionCookie(state, STATE_COOKIE)]);
  return res.redirect(302, url);
}

/** Google sends the visitor back here. */
export async function googleCallback(req, res) {
  const cleared = sessionCookie("", STATE_COOKIE);
  const state = query(req, "state", 200);
  // only the browser that started the sign-in can finish it
  if (!isMongoAuth() || !googleConfigured() || !state || state !== readCookie(req, STATE_COOKIE)) {
    setCookies(res, [cleared]);
    return googleDone(res, "expired");
  }
  const code = query(req, "code", 2000);
  const login = code ? await finishGoogle({ state, code }) : { error: "cancelled" };
  if (login.error) {
    setCookies(res, [cleared]);
    return googleDone(res, login.error);
  }
  const token = await createSession(login);
  await reactivate(login.userId);
  setCookies(res, [cleared, sessionCookie(""), sessionCookie(token, APP_SESSION_COOKIE)]);
  return googleDone(res);
}

const invalid = (field, message) => {
  throw new HttpError(400, { field, message });
};

/** Signup popup, "complete your profile": sends the code to the mobile number. */
export async function profileCode(req, res) {
  const firstName = text(req.body.firstName, 60);
  const lastName = text(req.body.lastName, 60);
  const phone = text(req.body.phone, 20).replace(/\D/g, "");
  if (firstName.length < 2) invalid("firstName", "Please enter at least 2 characters.");
  if (lastName.length < 2) invalid("lastName", "Please enter at least 2 characters.");
  if (phone.length !== 10) invalid("phone", "Please enter a valid phone number.");
  const verificationId = await startVerification(phone, { userId: req.viewer.id, firstName, lastName });
  return res.json({ verificationId, codeLength: OTP_LENGTH });
}

/** Signup popup, "verify your mobile number": the right code saves the profile. */
export async function profileVerify(req, res) {
  const verificationId = text(req.body.verificationId, 100);
  const ok = (await confirmCode(verificationId, text(req.body.code, 10))) && (await completeProfile(req.viewer.id, verificationId));
  if (!ok) throw new HttpError(400, { message: "The OTP you entered is invalid" });
  return res.json({ ok: true });
}

/** Sends the mobile verification code. */
export async function sendCode(req, res) {
  const phone = text(req.body.phone, 20).replace(/\D/g, "");
  if (phone.length !== 10) throw new HttpError(400, { message: "Please enter a valid phone number." });
  return res.json({ verificationId: await startVerification(phone) });
}

/** Checks the code; each code allows five attempts. */
export async function checkCode(req, res) {
  const ok = await confirmCode(text(req.body.verificationId, 100), text(req.body.code, 10));
  if (!ok) throw new HttpError(400, { message: "The OTP you entered is invalid" });
  return res.json({ ok: true });
}

export async function forgot(req, res) {
  const email = text(req.body.email);
  if (!EMAIL.test(email)) throw new HttpError(400, { message: "Please provide a valid email" });
  await requestPasswordReset(email);
  // the same answer for every address, so it cannot be used to find out who has an account
  return res.json({ message: "If an account exists for this e-mail, a link to reset the password has been sent." });
}

export async function reset(req, res) {
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!strongPassword(password)) throw new HttpError(400, { message: "The password does not meet the rules." });
  if (!(await resetPassword(text(req.body.key, 100), password))) {
    throw new HttpError(400, { message: "This link is no longer valid. Please ask for a new one." });
  }
  setCookies(res, [sessionCookie(""), sessionCookie("", APP_SESSION_COOKIE)]);
  return res.json({ message: "Your password has been changed. You can log in now." });
}

/** For the reset page: whether passwords are reset here, and whether the link is still good. */
export async function resetStatus(req, res) {
  const key = query(req, "key", 100);
  if (!isMongoAuth()) return res.json({ available: false, valid: false });
  return res.json({ available: true, valid: key ? await validResetKey(key).catch(() => false) : false });
}
