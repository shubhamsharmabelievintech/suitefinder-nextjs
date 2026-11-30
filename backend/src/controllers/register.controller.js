import { EMAIL, strongPassword } from "../services/auth/account.js";
import { APP_SESSION_COOKIE, createSession } from "../services/auth/session.js";
import { approveRoleChange, CODE_LENGTH, startRegistration, verifiedRegistration, verifyEmail } from "../services/register/accounts.js";
import { BASIC_PRICE, finishCheckout, offeredPlans, startCheckout } from "../services/register/checkout.js";
import { describeLocation, freeLocation, searchLocations } from "../services/register/locations.js";
import { publishableKey } from "../services/register/stripe.js";
import { collection } from "../services/shared.js";
import { currentViewer } from "../middleware/session.js";
import { sessionCookie, setCookies } from "../utils/cookies.js";
import { HttpError } from "../utils/errors.js";
import { query, text } from "../utils/request.js";

const refuse = (message, field = "", status = 400) => {
  throw new HttpError(status, { field, message });
};

/** Plans, payment settings and who is registering. */
export async function options(req, res) {
  const viewer = await currentViewer(req);
  const publishable = publishableKey();
  return res.json({
    plans: { ...(await offeredPlans()), free: { price: BASIC_PRICE } },
    payment: { ready: Boolean(publishable), publishableKey: publishable },
    codeLength: CODE_LENGTH,
    // a logged-in location owner starts at the location search, as in the theme
    viewer: viewer ? { role: viewer.role, firstName: viewer.firstName, lastName: viewer.lastName } : null,
  });
}

export async function locations(req, res) {
  const id = Number(query(req, "id", 20));
  if (id) {
    const location = await freeLocation(id);
    return res.json({ results: location ? [describeLocation(location)] : [] });
  }
  return res.json({ results: await searchLocations(query(req, "q", 100).trim()) });
}

export async function emailCode(req, res) {
  const body = req.body;
  const details = {
    firstName: text(body.firstName, 60),
    lastName: text(body.lastName, 60),
    email: text(body.email),
    phone: text(body.phone, 30).replace(/\D/g, ""),
    password: typeof body.password === "string" ? body.password : "",
  };
  if (!details.firstName) refuse("Please enter your first name.", "firstName");
  if (!details.lastName) refuse("Please enter your last name.", "lastName");
  if (!EMAIL.test(details.email)) refuse("Please enter a valid email address.", "email");
  if (details.phone.length < 7 || details.phone.length > 15) refuse("Please enter a valid mobile number.", "phone");
  if (!strongPassword(details.password)) refuse("Password must be at least 8 characters and include uppercase, lowercase, number and special character.", "password");
  if (body.smsConsent !== true) refuse("Please agree to receive text messages to continue.", "smsConsent");
  return res.json({ registrationId: await startRegistration(details), codeLength: CODE_LENGTH });
}

export async function emailVerify(req, res) {
  const result = await verifyEmail(text(req.body.registrationId, 100), text(req.body.code, 10));
  if (result.error) refuse(result.error, "code");
  return res.json(result);
}

export async function changeRole(req, res) {
  if (!(await approveRoleChange(text(req.body.registrationId, 100)))) refuse("Please verify your email again.", "code");
  return res.json({ ok: true });
}

export async function checkout(req, res) {
  if (!publishableKey()) refuse("Payment is not set up yet.", "card", 503);
  const body = req.body;
  const viewer = await currentViewer(req);
  let buyer;
  if (viewer?.role === "location") {
    buyer = { user: await (await collection("users")).findOne({ _id: viewer.id }) };
  } else {
    const registration = await verifiedRegistration(text(body.registrationId, 100));
    if (!registration) refuse("Please verify your email again.", "account", 401);
    buyer = { registration };
  }
  const plan = text(body.plan, 20);
  const interval = body.interval === "monthly" ? "monthly" : "annually";
  const paymentMethodId = text(body.paymentMethodId, 100);
  const given = body.billing ?? {};
  const billing = Object.fromEntries(["name", "address", "address2", "city", "state", "zip"].map((field) => [field, text(given[field], 100)]));
  if (!["free", "standard", "fave"].includes(plan)) refuse("Please choose a plan.", "plan");
  if (!/^pm_[A-Za-z0-9_]+$/.test(paymentMethodId)) refuse("Please re-enter your card details.", "card");
  for (const [field, message] of [["name", "Please enter the name on the card."], ["address", "Please add the address."], ["city", "Please add the city."], ["state", "Please add the state."], ["zip", "Please add the ZIP code."]]) {
    if (!billing[field]) refuse(message, field);
  }
  if (body.acceptTerms !== true) refuse("Please accept Terms & Conditions", "terms");
  const result = await startCheckout(buyer, { locationId: Number(body.locationId), plan, interval, paymentMethodId, billing });
  if (result.error) refuse(result.error, result.field);
  return res.json(result);
}

/** Completes the registration and logs the new owner in. */
export async function confirm(req, res) {
  const result = await finishCheckout(text(req.body.claimId, 100));
  if (result.error) refuse(result.error, result.field);
  const token = await createSession(result);
  setCookies(res, [sessionCookie(""), sessionCookie(token, APP_SESSION_COOKIE)]);
  return res.json({ ok: true, locationId: result.locationId, locationUrl: `/locations/${result.slug}` });
}
