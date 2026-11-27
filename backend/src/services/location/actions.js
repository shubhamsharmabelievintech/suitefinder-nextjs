import { send } from "../mail/mail.js";
import { collection, decode, metaText, settings, siteUrl, termNames } from "../shared.js";
import { insert, remove, takeCredit } from "./action-store.js";

// Follow, message, offer request, tour request and view count of a location, with the records the theme writes
// (saveLocations, send_chat_msg, prof_loggedin_Form, recentlyViewdLocations). E-mails go to the test outbox.
// Not rebuilt: lead charges (step 9), HubSpot, live notifications (Pusher) and automatic replies.

const TEAM = "mae@suitefinder.net";
const CREDIT_LIMIT = "your monthly credit limit has been exceeds!";

export class ActionError extends Error {}

/** The published location and the professional, as one object the actions below use. */
export async function actionContext(viewer, locationId) {
  const location = await (await collection("locations")).findOne({ _id: locationId, status: "publish", "meta.hide_status": { $ne: "yes" } });
  if (!location) throw new ActionError("This location is not available.");
  const user = await (await collection("users")).findOne({ _id: viewer.id });
  if (!user) throw new ActionError("Please log in again.");
  const meta = location.meta ?? {};
  const ownerId = parseInt(metaText(meta.user_claim_id), 10) || 0;
  const owner = ownerId ? await (await collection("users")).findOne({ _id: ownerId }, { projection: { email: 1, roles: 1 } }) : null;
  const firstName = decode(metaText(user.meta?.first_name));
  const lastName = decode(metaText(user.meta?.last_name));
  return {
    location,
    user,
    owner,
    ownerId,
    meta,
    title: decode(location.title),
    firstName,
    fullName: `${firstName} ${lastName}`.trim(),
    shortName: `${firstName} ${lastName.slice(0, 1).toUpperCase()}.`,
  };
}

/** Text of a WordPress e-mail template: placeholders filled, HTML removed (the test outbox holds plain text). */
async function template(subjectKey, contentKey, values) {
  const options = await settings([subjectKey, contentKey]);
  const fill = (value) => Object.entries(values).reduce((out, [key, replacement]) => out.replaceAll(`{${key}}`, replacement), String(value ?? ""));
  const content = fill(options[contentKey])
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, "");
  return { subject: fill(options[subjectKey]), text: decode(content).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim() };
}

const locationUrl = (location) => `${process.env.SITE_URL ?? ""}/locations/${location.slug}`;

const notify = (context, category) =>
  insert("notifications", { from_user_id: context.user._id, to_user_id: context.ownerId, location_id: context.location._id, category });

const activity = (context, data) =>
  insert("activities", {
    user_id: context.user._id,
    location_id: context.location._id,
    primary_trade: metaText(context.user.meta?.primary_trade),
    profName: context.fullName, // as addActivitiesData() in the theme
    zipcode: "",
    charge: 0, // lead charges come with the payment step
    offerDetails: "Off",
    ...data,
  });

/**
 * Whether the location gets this lead without paying: "On" for SuiteFinder Fave, a lead already paid or one of the two
 * free leads of "smm" (which it uses up), otherwise "Off"; null for plans the theme records no activity for.
 */
async function leadAccess({ location, user, meta }) {
  const plan = metaText(meta.subscription_name);
  if (!["sff", "smm", "Free"].includes(plan)) return null;
  if (plan === "sff") return "On";
  const paid = await (await collection("leadPayment")).findOne({
    payment_status: { $in: ["Successfull", "Processing"] },
    location_id: { $in: [location._id, String(location._id)] },
    prof_id: { $in: [user._id, String(user._id)] },
  });
  return paid || (plan === "smm" && (await takeFreeLead(location))) ? "On" : "Off";
}

/** The activity of a follow, message or offer request at a claimed location. */
async function leadActivity(context, category, globalId = 0) {
  const access = await leadAccess(context);
  if (access) await activity(context, { global_id: globalId, category, accept_enquiry: access });
}

/** Adds the location to the saved list; null when it was already there. */
async function addSaved({ user, location }) {
  const saved = await collection("savedLocations");
  if (await saved.findOne({ user_id: user._id, location_id: location._id }, { projection: { _id: 1 } })) return null;
  return insert("savedLocations", {
    user_id: user._id,
    location_id: location._id,
    view_date: new Date(new Date().toISOString().slice(0, 10)),
    updated_at: String(Math.floor(Date.now() / 1000)),
  });
}

/** The Follow button: saves the location, or removes it when it is already saved. */
export async function toggleFollow(context) {
  const { user, location } = context;
  const filter = { user_id: user._id, location_id: location._id };
  const existing = await (await collection("savedLocations")).find(filter, { projection: { _id: 1 } }).toArray();
  if (existing.length) {
    const ids = await remove("savedLocations", filter);
    await remove("activities", { global_id: { $in: ids }, category: "Follow", user_id: user._id });
    return { type: "dataDeleted" };
  }
  const record = await addSaved(context);
  if (!record) return { type: "dataInserted" };
  if (metaText(context.meta.location_claim_status) === "claimed") {
    await leadActivity(context, "Follow", record._id);
    await notify(context, "Follow");
  } else {
    const mail = await template(
      "options_follower_mail_content_for_location_user_follower_mail_subject",
      "options_follower_mail_content_for_location_user_follower_mail_content",
      { follower_name: context.firstName, location_name: context.title, location: locationUrl(location) },
    );
    await send({ to: metaText(context.meta.owner_email) || TEAM, ...mail });
  }
  return { type: "dataInserted" };
}

/** "Send a message" (type "dm") and "Request Offer" (type "requested"). */
export async function sendMessage(context, type, text) {
  const { user, location, meta, firstName, title } = context;
  const requested = type === "requested";
  const message = requested ? `${firstName} is searching for a salon rental and requested an offer for ${title}` : text.trim();
  if (!message) throw new ActionError("Please write the message");
  if (!(await takeCredit(user))) throw new ActionError(CREDIT_LIMIT);

  const claimed = metaText(meta.location_claim_status) === "claimed";
  let subject = requested ? `${firstName} requested pricing at ${title}` : `${firstName} sent a message to ${title} location`;
  if (!claimed) {
    subject = requested ? `${firstName} requested pricing at your unclaimed ${title}` : `${firstName} sent a message to your unclaimed ${title} location`;
  }
  await insert("messages", {
    from_user_id: user._id,
    to_user_id: context.ownerId,
    subject,
    body: message,
    location_id: location._id,
    udate: String(Math.floor(Date.now() / 1000)),
    seen: 0,
    insta_offer: claimed && requested ? 0 : null,
    message_view: requested ? 1 : 0,
  });
  if (claimed) await leadActivity(context, requested ? "Request Price" : "Dm Price");
  await notify(context, requested ? "Price Requested" : "Message");
  const ownerEmail = metaText(meta.owner_email);
  if (!claimed && ownerEmail) await send({ to: ownerEmail, subject, text: `${message}\n\n${locationUrl(location)}` });
  if (requested) await addSaved(context); // an offer request also follows the location
}

const mask = (value) => (value.length > 2 ? `${value.slice(0, 2)}****` : "****");

/** "Book Tour": dates are "YYYY-MM-DD" strings within the next 14 days. */
export async function requestTour(context, dates) {
  const { user, location, meta, owner, title, fullName } = context;
  const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  const chosen = [...new Set(dates)].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= day(0) && date <= day(15)).sort();
  if (!chosen.length) throw new ActionError("Please select the dates!");
  const tours = await collection("tourRequests");
  const recent = await tours.findOne({ user_id: user._id, location_id: location._id, updated_at: { $gte: new Date(Date.now() - 30 * 86400000) } });
  if (recent) return; // the button shows "Tour Requested" for 30 days
  if (!(await takeCredit(user))) throw new ActionError(CREDIT_LIMIT);

  const userMeta = user.meta ?? {};
  const selected = chosen.join(", ");
  const phone = metaText(userMeta.phone_number);
  const budget = (key) => metaText(userMeta[key]).replace(/^\$+|\$+$/g, "");
  const tour = await insert("tourRequests", {
    selected_dates: selected,
    email_address: user.email,
    phone_number: phone,
    location_id: location._id,
    user_id: user._id,
    user_type: "professional",
    location_tour_action: metaText(meta.tour_action),
    primary_trade: metaText(userMeta.trades),
    move_in: metaText(userMeta.days),
    space: metaText(userMeta.seats),
    weekly_min_budget: budget("price_low"),
    weekly_max_budget: budget("price_high"),
    view_date: new Date(day(0)),
  });
  const recordTour = (access) => activity(context, { global_id: tour._id, category: "Tour Request", accept_enquiry: access, offerDetails: null });

  const values = {
    name: fullName,
    email: user.email,
    phone,
    date: selected,
    trades: metaText(userMeta.primary_trade),
    days: "",
    seats: "",
    lowest: budget("price_low"),
    highest: budget("price_high"),
    location_name: title,
    locationName: title,
    location: locationUrl(location),
    url: `${process.env.SITE_URL ?? ""}/${marketPath(location)}`,
    meeting_link: `${await siteUrl()}/meeting-scheduler/`,
  };
  const plan = metaText(meta.subscription_name);

  if (plan) {
    // The owner receives the lead only when it costs nothing: SuiteFinder Fave, the first two free leads of "smm",
    // or a lead that was already paid. Charging for other leads comes with the payment step.
    const paid = await (await collection("leadPayment")).findOne({
      payment_status: { $in: ["Successfull", "Processing"] },
      location_id: { $in: [location._id, String(location._id)] },
      prof_id: { $in: [user._id, String(user._id)] },
    });
    const free = plan === "sff" || paid || (plan === "smm" && (await takeFreeLead(location)));
    await recordTour(free ? "On" : "Off");
    if (free && context.ownerId) {
      const mail = await template("options_location_operator_mail-_content_location_owner_mail-_subject", "options_location_operator_mail-_content_location_owner_content", values);
      await insert("messages", {
        from_user_id: user._id,
        to_user_id: context.ownerId,
        subject: `${mail.subject}-${location._id}-${context.ownerId}-${user._id}`,
        body: mail.text,
        location_id: location._id,
        tour_request: "yes",
        payment_status: "success",
        seen: 0,
        message_view: 0,
      });
      if (owner?.email) await send({ to: owner.email, ...mail });
    }
    return;
  }

  // no plan: the same three e-mails as the theme
  await recordTour("Off");
  const off = metaText(meta.tour_action) === "Off";
  if (owner?.email && off && !owner.roles?.includes("FreeUser")) {
    await send({
      to: owner.email,
      ...(await template("options_tour_now_-_not_accepting_tour_now_-_not_accepting-_subject", "options_tour_now_-_not_accepting_tour_now_-_not_accepting-_content", values)),
    });
  }
  if (!owner?.email || off) {
    await send({
      to: user.email,
      ...(await template("options_tour_now_disabledunclaimed_tour_now_disabledunclaimed-_subject", "options_tour_now_disabledunclaimed_tour_now_disabledunclaimed", values)),
    });
  }
  const cmsEmail = metaText(meta.owner_email);
  if ((cmsEmail && !owner?.email) || (owner?.email && off)) {
    // the professional's contact details are hidden from a location that has not joined
    const mail = await template("options_unclaimed_locations_mail_uncliamed_mail_subject", "options_unclaimed_locations_mail_uncliamed_mail_content", {
      ...values,
      name: mask(fullName),
      email: `${user.email.slice(0, 2)}**********@gmail.com`,
      phone: `${phone.slice(0, 2)}********`,
    });
    await send({ to: off ? owner.email : cmsEmail, ...mail });
  }
}

function marketPath(location) {
  const slug = location.terms?.market?.[0]?.slug ?? termNames(location, "market")[0]?.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return slug ? `salon-suites-for-rent-in-${slug}` : "";
}

/** The two free tour leads of the "smm" plan; the application counts its own in "appLocationState". */
async function takeFreeLead(location) {
  const states = await collection("appLocationState");
  await states.updateOne(
    { _id: location._id, freeLeads: { $exists: false } },
    { $set: { freeLeads: parseInt(metaText(location.meta?.smm_free_leads_count), 10) || 0 } },
    { upsert: true },
  ).catch((error) => {
    if (error.code !== 11000) throw error;
  });
  return (await states.updateOne({ _id: location._id, freeLeads: { $lt: 2 } }, { $inc: { freeLeads: 1 } })).modifiedCount === 1;
}

/** Counts one view per visitor and location in 24 hours. Only visitors and professionals are counted. */
export async function recordView(viewer, locationId, ip) {
  if (viewer && viewer.role !== "professional") return false;
  const locations = await collection("locations");
  if (!(await locations.findOne({ _id: locationId, status: "publish" }, { projection: { _id: 1 } }))) return false;
  const visitor = `${ip}_${viewer?.id ?? 0}`;
  const views = await collection("recentlyViewed");
  const seen = await views.findOne({
    location_id: locationId,
    page_name: "single_location",
    user_ip: visitor,
    created_at: { $gte: new Date(Date.now() - 86400000) },
  });
  if (seen) return false;
  await insert("recentlyViewed", {
    location_id: locationId,
    user_id: viewer?.id ?? 0,
    page_name: "single_location",
    user_ip: visitor,
    view_date: new Date(new Date().toISOString().slice(0, 10)),
    updated_at: String(Math.floor(Date.now() / 1000)),
  });
  await (await collection("appLocationState")).updateOne({ _id: locationId }, { $inc: { views: 1 } }, { upsert: true });
  return true;
}
