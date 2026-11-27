import { collection, decode, metaText, settings } from "../shared.js";

// The bell of the header (new-template-parts/notification-panel.php): notifications of the last five days.

const DAYS = 5;
const MOST = 100;
const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How far the time zone is ahead of UTC at this moment, in milliseconds. */
function zoneOffset(date, zone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(date)
      .map((part) => [part.type, Number(part.value)]),
  );
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(date.getTime() / 1000) * 1000;
}

async function siteClock() {
  const { timezone_string: zone, gmt_offset: hours } = await settings(["timezone_string", "gmt_offset"]);
  const offset = (date) => (zone ? zoneOffset(date, zone) : (Number(hours) || 0) * HOUR);
  return {
    // WordPress stores these times as the clock of the site; this application stores real (UTC) times
    moment: (doc) => (doc.appOwned ? doc.created_at : new Date(doc.created_at.getTime() - offset(doc.created_at))),
    day: (date) => new Date(date.getTime() + offset(date)).toISOString().slice(0, 10),
  };
}

/** "5 mins ago", as human_time_diff() writes it. */
export function timeAgo(date, now = new Date()) {
  const passed = Math.max(now - date, 0);
  const [size, one, many] = passed < MINUTE ? [1000, "second", "seconds"] : passed < HOUR ? [MINUTE, "min", "mins"] : passed < DAY ? [HOUR, "hour", "hours"] : [DAY, "day", "days"];
  const count = Math.max(Math.round(passed / size), 1);
  return `${count} ${count === 1 ? one : many} ago`;
}

function sentence(category, professional, from, location) {
  switch (category) {
    case "Message":
      return professional ? `${location} sent you a message` : `${from} sent you a message at ${location}`;
    case "Follow":
      return `${from} started following your location ${location}.`;
    case "Tour Request":
      return `${from} requested a tour at ${location}.`;
    case "Price Requested":
      return `${from} requested suite pricing at ${location}.`;
    case "Request Price":
      return `${from} is searching for a salon rental and requested an offer for ${location}.`;
    case "My Offer":
      return professional ? `${location} sent you an Offer` : "";
    default:
      return `${from} performed an action at ${location}.`;
  }
}

/** Newest first. Only locations and professionals have notifications. */
export async function listNotifications(viewer, now = new Date()) {
  if (!["professional", "location"].includes(viewer.role)) return [];
  const professional = viewer.role === "professional";
  const clock = await siteClock();
  // one day more than needed, because the two kinds of stored times differ by the time zone
  const docs = await (await collection("notifications"))
    .find({ to_user_id: viewer.id, created_at: { $gte: new Date(now - (DAYS + 1) * DAY) } })
    .toArray();
  const recent = docs
    .map((doc) => ({ doc, at: clock.moment(doc) }))
    .filter(({ at }) => at >= now - DAYS * DAY)
    .sort((a, b) => b.at - a.at || b.doc._id - a.doc._id)
    .slice(0, MOST);

  const ids = (field) => [...new Set(recent.map(({ doc }) => Number(doc[field])))];
  const [locations, users] = await Promise.all([
    (await collection("locations")).find({ _id: { $in: ids("location_id") } }, { projection: { title: 1 } }).toArray(),
    // only the name is read, and only its first letter of the family name is shown
    (await collection("users")).find({ _id: { $in: ids("from_user_id") } }, { projection: { "meta.first_name": 1, "meta.last_name": 1 } }).toArray(),
  ]);
  const today = clock.day(now);

  return recent
    .map(({ doc, at }) => {
      const location = decode(locations.find((item) => item._id === Number(doc.location_id))?.title) || "Unknown Location";
      const user = users.find((item) => item._id === Number(doc.from_user_id));
      const first = decode(metaText(user?.meta?.first_name));
      const initial = decode(metaText(user?.meta?.last_name)).charAt(0).toUpperCase();
      const from = [first, initial && `${initial}.`].filter(Boolean).join(" ") || "Unknown User";
      return {
        id: doc._id,
        text: sentence(doc.category, professional, from, location),
        initial: (professional ? location : from).charAt(0).toUpperCase(),
        today: clock.day(at) === today,
        ago: timeAgo(at, now),
        at: at.getTime(),
        locationId: Number(doc.location_id),
        fromUserId: Number(doc.from_user_id),
      };
    })
    .filter((item) => item.text);
}
