import { insert } from "../location/action-store.js";
import { collection, decode, metaText, safeHtml, settings } from "../shared.js";

// Inbox of the professional (get_locations_prof_users, get_professional_user_data and send_chat_msg in the theme):
// one conversation per location. Replies cost no credit. Live updates (Pusher) and automatic replies are not rebuilt.

const GAP_MINUTES = 10; // a time is written again after a pause of this length

const escapeHtml = (value) => value.replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]);

/** Message text as safe HTML. WordPress mail templates are HTML; typed messages are plain text. */
function bodyHtml(body) {
  const text = String(body ?? "");
  return /<\/?(p|br|div|a|b|i|u|strong|em|span|img|table|ul|ol|li|h[1-6])\b[^>]*>/i.test(text) ? safeHtml(text) : escapeHtml(text);
}

const preview = (body) =>
  decode(String(body ?? "").replace(/<(script|style)\b[\s\S]*?<\/(script|style)>/gi, "").replace(/<\/?[a-z][^>]*>/gi, " "))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

/** "Today, 4:05 PM", "Monday, 4:05 PM", "Nov 3" in the time zone of the site (formatMessageTime()). */
async function timeFormatter(now = new Date()) {
  const { timezone_string: zone, gmt_offset: offset } = await settings(["timezone_string", "gmt_offset"]);
  const shift = zone ? 0 : (Number(offset) || 0) * 3600000;
  const format = (options) => {
    const formatter = new Intl.DateTimeFormat("en-US", { timeZone: zone || "UTC", ...options });
    return (date) => formatter.format(new Date(date.getTime() + shift));
  };
  const clock = format({ hour: "numeric", minute: "2-digit" });
  const weekday = format({ weekday: "long" });
  const year = format({ year: "numeric" });
  const monthDay = format({ month: "short", day: "numeric" });
  return (date) => {
    if (!date) return "";
    const days = Math.floor(Math.abs(now - date) / 86400000);
    if (days === 0) return `Today, ${clock(date)}`;
    if (days === 1) return `Yesterday, ${clock(date)}`;
    if (days < 7) return `${weekday(date)}, ${clock(date)}`;
    return year(date) === year(now) ? monthDay(date) : `${monthDay(date)} ${year(date)}`;
  };
}

const mine = (userId) => ({ $or: [{ from_user_id: userId }, { to_user_id: userId }] });
const unreadByMe = (message, userId) => message.to_user_id === userId && message.message_view === 0;

/** Conversations, the one with the newest message first. */
export async function listThreads(userId) {
  const messages = await (await collection("messages"))
    .find(mine(userId), { projection: { location_id: 1, from_user_id: 1, to_user_id: 1, body: 1, created_at: 1, message_view: 1 } })
    .sort({ created_at: -1, _id: -1 })
    .toArray();
  const threads = new Map();
  for (const message of messages) {
    const id = Number(message.location_id);
    const thread = threads.get(id) ?? { locationId: id, latest: message, received: null, unread: 0 };
    if (message.to_user_id === userId) thread.received ??= message;
    if (unreadByMe(message, userId)) thread.unread += 1;
    threads.set(id, thread);
  }
  const locations = await (await collection("locations")).find({ _id: { $in: [...threads.keys()] } }, { projection: { title: 1 } }).toArray();
  const names = new Map(locations.map((doc) => [doc._id, decode(doc.title)]));
  const time = await timeFormatter();
  return [...threads.values()]
    .filter((thread) => names.has(thread.locationId))
    .map((thread) => ({
      locationId: thread.locationId,
      name: names.get(thread.locationId),
      preview: preview((thread.received ?? thread.latest).body),
      time: time(thread.latest.created_at),
      unread: thread.unread,
    }));
}

function trigger(subject) {
  const text = String(subject ?? "").toLowerCase();
  if (text.includes("suitefinder tour")) return "Tour Requested";
  if (text.includes("requested")) return "Offer Requested";
  return text.includes("following") ? "Following" : "";
}

/** One conversation, oldest first; the messages received in it become read. null when there is no such location. */
export async function readThread(userId, locationId) {
  const location = await (await collection("locations")).findOne({ _id: locationId }, { projection: { title: 1, slug: 1, status: 1 } });
  if (!location) return null;
  const messages = await collection("messages");
  const docs = await messages.find({ location_id: locationId, ...mine(userId) }).sort({ created_at: 1, _id: 1 }).toArray();
  // a conversation can only be started from a published location
  if (!docs.length && location.status !== "publish") return null;

  const unread = docs.filter((doc) => unreadByMe(doc, userId) || (doc.to_user_id === userId && doc.seen !== 1)).map((doc) => doc._id);
  // "appOwned": the next migration keeps the read state
  if (unread.length) await messages.updateMany({ _id: { $in: unread } }, { $set: { seen: 1, message_view: 1, appOwned: true } });

  const time = await timeFormatter();
  return {
    locationId,
    name: decode(location.title),
    url: location.status === "publish" ? `/locations/${location.slug}` : "",
    messages: docs.map((doc, index) => {
      const before = docs[index - 1];
      const paused = !before || doc.created_at - before.created_at >= GAP_MINUTES * 60000;
      return {
        id: doc._id,
        mine: doc.from_user_id === userId,
        html: doc.tour_request === "no" ? "" : bodyHtml(doc.body),
        time: paused ? time(doc.created_at) : "",
        trigger: trigger(doc.subject),
      };
    }),
  };
}

/** Sends a message to the owner of the location. Returns false when there is no conversation to answer. */
export async function sendReply(user, locationId, body) {
  const location = await (await collection("locations")).findOne({ _id: locationId }, { projection: { title: 1, status: 1, "meta.user_claim_id": 1 } });
  if (!location) return false;
  const existing = await (await collection("messages")).findOne({ location_id: locationId, ...mine(user.id) }, { projection: { _id: 1 } });
  if (!existing && location.status !== "publish") return false;
  const ownerId = parseInt(metaText(location.meta?.user_claim_id), 10) || 0;
  await insert("messages", {
    from_user_id: user.id,
    to_user_id: ownerId,
    subject: `${user.firstName} sent a message to ${decode(location.title)} location`,
    body,
    location_id: locationId,
    udate: String(Math.floor(Date.now() / 1000)),
    seen: 0,
    message_view: 0,
  });
  await insert("notifications", { from_user_id: user.id, to_user_id: ownerId, location_id: locationId, category: "Message" });
  await (await collection("appUserState")).updateOne({ _id: user.id }, { $set: { profCompleted: "no" } }, { upsert: true });
  return true;
}
