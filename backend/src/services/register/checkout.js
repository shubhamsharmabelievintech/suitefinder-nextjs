import { randomBytes } from "node:crypto";
import { createUser, expiring, findByEmail } from "../auth/account.js";
import { insert } from "../location/action-store.js";
import { send } from "../mail/mail.js";
import { collection, decode, metaText } from "../shared.js";
import { registrationById } from "./accounts.js";
import { freeLocation } from "./locations.js";
import { stripe, StripeError } from "./stripe.js";

// Payment and claim (register_location_user_free / register_location_user_custom).
//
// 1. startCheckout: reserves the location and creates the charge at Stripe.
// 2. The browser confirms the card with Stripe (3-D Secure included).
// 3. finishCheckout: asks Stripe whether the money arrived, then creates the account and claims the location.

const RESERVED_MINUTES = 30;
export const BASIC_PRICE = 1;
const PLAN_KEYS = { standard: "smm", fave: "sff" };
const PLAN_NAMES = { free: "Basic", standard: "Upgraded", fave: "Premium" };

/** The subscription plans offered at registration, with their prices. */
export async function offeredPlans() {
  const docs = await (await collection("plans"))
    .find({ status: "publish", "meta.user_type": /^location$/i, "meta.subscription_type": "new", "meta.subscription_name": { $in: Object.values(PLAN_KEYS) } })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();
  return Object.fromEntries(
    Object.entries(PLAN_KEYS).flatMap(([key, name]) => {
      const plan = docs.find((doc) => metaText(doc.meta.subscription_name) === name);
      if (!plan) return [];
      return [[key, { id: plan._id, name, monthly: Number(metaText(plan.meta.subscription_price)), annual: Number(metaText(plan.meta.subscription_annual_price)) }]];
    }),
  );
}

const claims = () => expiring("registrationClaims");
const refuse = (message, field) => ({ error: message, field });
const TAKEN = "Your location is already claimed!";

/** Ends an unfinished payment, so that nothing is charged later. */
async function release(claim) {
  await (await claims()).deleteOne({ _id: claim._id, claimId: claim.claimId });
  try {
    if (claim.subscriptionId) await stripe("DELETE", `subscriptions/${claim.subscriptionId}`);
    else if (claim.paymentIntentId) await stripe("POST", `payment_intents/${claim.paymentIntentId}/cancel`, {});
  } catch (error) {
    console.error("[register] unfinished payment not cancelled:", error.message);
  }
}

/**
 * Reserves the location for this buyer and creates the charge. "buyer" is { registration } or { user } (a logged-in
 * location owner). Returns { claimId, clientSecret } or { error }.
 */
export async function startCheckout(buyer, { locationId, plan, interval, paymentMethodId, billing }) {
  const location = await freeLocation(locationId);
  if (!location) return refuse(TAKEN, "location");
  const plans = await offeredPlans();
  const offer = plans[plan];
  if (plan !== "free" && !offer) return refuse("Please choose a plan.", "plan");
  const person = buyer.registration ?? buyer.user;
  const price = plan === "free" ? BASIC_PRICE : interval === "monthly" ? offer.monthly : offer.annual;
  if (!(price > 0)) return refuse("This plan cannot be bought at the moment.", "plan");

  // one buyer at a time; an own earlier attempt is replaced
  const store = await claims();
  const owner = buyer.registration ? `r:${buyer.registration._id}` : `u:${buyer.user._id}`;
  const existing = await store.findOne({ _id: locationId });
  if (existing) {
    if (existing.owner !== owner && existing.expiresAt > new Date()) return refuse("Someone else is registering this location right now. Please try again later.", "location");
    if (await paid(existing)) return { claimId: existing.claimId, clientSecret: null }; // already charged: only finish
    await release(existing);
  }
  const claimId = randomBytes(24).toString("base64url");
  const claim = {
    _id: locationId,
    claimId,
    owner,
    plan,
    planId: offer?.id ?? null,
    planName: offer?.name ?? "Free",
    interval: plan === "free" ? "one_time" : interval,
    price,
    expiresAt: new Date(Date.now() + RESERVED_MINUTES * 60000),
  };
  try {
    await store.insertOne(claim);
  } catch (error) {
    if (error.code === 11000) return refuse("Someone else is registering this location right now. Please try again later.", "location");
    throw error;
  }

  try {
    const title = decode(location.title);
    const email = person.email;
    const name = billing.name;
    const address = { line1: billing.address, line2: billing.address2, city: billing.city, state: billing.state, postal_code: billing.zip, country: "US" };
    const customer = await stripe("POST", "customers", { name, email, address, metadata: { location_id: locationId } }, { idempotencyKey: `${claimId}-customer` });
    await stripe("POST", `payment_methods/${paymentMethodId}/attach`, { customer: customer.id });
    await stripe("POST", `customers/${customer.id}`, { invoice_settings: { default_payment_method: paymentMethodId } });
    let intent;
    const changes = { customerId: customer.id };
    if (plan === "free") {
      intent = await stripe(
        "POST",
        "payment_intents",
        { amount: BASIC_PRICE * 100, currency: "usd", customer: customer.id, payment_method: paymentMethodId, payment_method_types: ["card"], description: `Basic plan charge - ${title}`, metadata: { location_id: locationId } },
        { idempotencyKey: `${claimId}-charge` },
      );
    } else {
      const product = await stripe("POST", "products", { name: `${offer.name}-${title}` }, { idempotencyKey: `${claimId}-product` });
      const subscription = await stripe(
        "POST",
        "subscriptions",
        {
          customer: customer.id,
          items: [{ price_data: { currency: "usd", product: product.id, unit_amount: Math.round(price * 100), recurring: { interval: interval === "monthly" ? "month" : "year" } } }],
          default_payment_method: paymentMethodId,
          payment_behavior: "default_incomplete",
          payment_settings: { save_default_payment_method: "on_subscription" },
          expand: ["latest_invoice.payment_intent"],
          metadata: { location_id: locationId, subscription_id: offer.id },
        },
        { idempotencyKey: `${claimId}-subscription` },
      );
      intent = subscription.latest_invoice?.payment_intent;
      Object.assign(changes, { subscriptionId: subscription.id, productId: product.id, invoiceId: subscription.latest_invoice?.id });
    }
    if (!intent?.id || !intent.client_secret) throw new StripeError("Stripe did not return a payment");
    changes.paymentIntentId = intent.id;
    await store.updateOne({ _id: locationId, claimId }, { $set: changes });
    return { claimId, clientSecret: intent.client_secret };
  } catch (error) {
    await release((await store.findOne({ _id: locationId, claimId })) ?? claim);
    if (!(error instanceof StripeError)) throw error;
    console.error("[register] payment not started:", error.message);
    return refuse(error.card ? error.message : "Something went wrong. Please re-enter your card details.", "card");
  }
}

/** The payment of a claim when Stripe has the money (or is collecting it), otherwise null. */
async function paid(claim) {
  if (!claim.paymentIntentId) return null;
  const intent = await stripe("GET", `payment_intents/${claim.paymentIntentId}`);
  return ["succeeded", "processing"].includes(intent.status) && intent.customer === claim.customerId ? intent : null;
}

async function claimedMail(email, firstName, lastName, subscription) {
  const template = await (await collection("emails")).findOne({ _id: 7 });
  const body = template?.content
    ? String(template.content)
        .replace(/{firstname}/gi, firstName)
        .replace(/{lastname}/gi, lastName)
        .replace(/{current_subscription}/gi, subscription)
        .replace(/<[^>]*>/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : `Hi ${firstName},\n\nCongratulations - you have successfully registered your location. Your current subscription is ${subscription}.`;
  await send({ to: email, subject: template?.subject || "Location Claimed Successfully", text: body });
}

/** The account of the buyer, created or turned into a location account. */
async function ownerAccount(claim) {
  const users = await collection("users");
  const [kind, key] = [claim.owner.slice(0, 1), claim.owner.slice(2)];
  const registration = kind === "r" ? await registrationById(key) : null;
  let user = kind === "r" ? registration && (await findByEmail(registration.email)) : await users.findOne({ _id: Number(key) });
  if (kind === "r" && !registration && !user) return null;
  const person = registration
    ? { firstName: registration.firstName, lastName: registration.lastName, phone: registration.phone }
    : { firstName: metaText(user.meta?.first_name), lastName: metaText(user.meta?.last_name), phone: metaText(user.meta?.phone_number) };
  const meta = {
    first_name: person.firstName,
    last_name: person.lastName,
    phone_number: person.phone,
    location_claimed_status: "true",
    email_active_status: "true",
    location_clm_id: String(claim._id),
    subscription_name: claim.plan === "free" ? "Free" : claim.planName,
  };
  if (!user) {
    user = await createUser({ email: registration.email, firstName: person.firstName, lastName: person.lastName, hash: registration.passwordHash, role: "location", meta: { ...meta, claimed_location: [String(claim._id)] } });
    if (!user) user = await findByEmail(registration.email);
  }
  // an existing account keeps its password
  const claimed = [...new Set([user.meta?.claimed_location ?? [], String(claim._id)].flat().map(String))];
  await users.updateOne(
    { _id: user._id },
    { $set: { roles: ["location"], appOwned: true, ...Object.fromEntries(Object.entries({ ...meta, claimed_location: claimed }).map(([field, value]) => [`meta.${field}`, value])) } },
  );
  const credential = await (await collection("userCredentials")).findOne({ _id: user._id });
  return { userId: user._id, hash: credential?.hash, email: user.email, ...person };
}

/** After the card was confirmed: { userId, hash, locationId } of the new owner, or { error }. */
export async function finishCheckout(claimId) {
  const store = await claims();
  const claim = await store.findOne({ claimId });
  if (!claim) return refuse("This payment is no longer open. Please start again.");
  const intent = await paid(claim);
  if (!intent) return refuse("Your payment has been declined.", "card");
  // only one request may finish
  const taken = await store.findOneAndUpdate({ _id: claim._id, claimId, finishing: { $ne: true } }, { $set: { finishing: true, expiresAt: new Date(Date.now() + 86400000) } });
  if (!taken) return refuse("Your registration is being completed. Please wait a moment.");
  try {
    const locations = await collection("locations");
    if (!(await freeLocation(claim._id))) {
      console.error(`[register] location ${claim._id} was claimed while payment ${claim.paymentIntentId} succeeded: refund needed`);
      return refuse("Your location is already claimed! Please contact support@suitefinder.net about your payment.");
    }
    const owner = await ownerAccount(claim);
    if (!owner?.hash) throw new Error("The account of the registration could not be prepared");
    const free = claim.plan === "free";
    await insert("payment", {
      location_id: claim._id,
      user_id: owner.userId,
      ...(free ? {} : { subscription_id: claim.planId }),
      payment_status: intent.status === "succeeded" ? "Successfull" : "Processing",
      payment_amount: claim.price,
      stripe_customer: claim.customerId,
      stripe_plan: claim.productId ?? "",
      stripe_charge: String(intent.latest_charge ?? ""),
      stripe_subscription: claim.subscriptionId ?? "free",
      invoice_id: claim.invoiceId ?? "",
      is_deleted: null,
    });
    const set = {
      location_claim_status: "claimed",
      user_claim_id: String(owner.userId),
      first_name: owner.firstName,
      last_name: owner.lastName,
      owner_email: owner.email,
      owner_phone: owner.phone,
      tour_action: free ? "Off" : "On",
      subscription_name: free ? "Free" : claim.planName,
      planData: "new",
      price: String(claim.price),
      termConditons: "true",
      register_location_status: "purchased",
      updateBillingDetails: "yes",
      profile_setup: "inprogress",
      payment_status: "processing",
      ...(free ? {} : { subscription_id: String(claim.planId), plantype: claim.interval, recurring_payment: claim.interval === "monthly" ? "Monthly" : "Yearly", stripe_subscription_id: claim.subscriptionId }),
    };
    // "appOwned": `npm run migrate` no longer replaces this location with the WordPress one
    await locations.updateOne({ _id: claim._id }, { $set: { appOwned: true, ...Object.fromEntries(Object.entries(set).map(([field, value]) => [`meta.${field}`, value])) }, $unset: { _syncRun: "" } });
    await claimedMail(owner.email, owner.firstName, owner.lastName, free ? "Free" : `${PLAN_NAMES[claim.plan]} (${claim.interval === "monthly" ? "monthly" : "annual"})`);
    await store.deleteOne({ _id: claim._id, claimId });
    if (claim.owner.startsWith("r:")) await (await expiring("registrations")).deleteOne({ _id: claim.owner.slice(2) });
    const location = await locations.findOne({ _id: claim._id }, { projection: { slug: 1 } });
    return { userId: owner.userId, hash: owner.hash, locationId: claim._id, slug: location.slug };
  } catch (error) {
    await store.updateOne({ _id: claim._id, claimId }, { $set: { finishing: false } }); // can be tried again
    throw error;
  }
}

