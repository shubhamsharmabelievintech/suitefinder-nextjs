// What happens to copied records before they go into the demo database.

export const LOCAL_URI = "mongodb://127.0.0.1:27017";

const PICTURES = "https://stagewp.suitefinder.net";
const SITES = String.raw`https?:\/\/(?:localhost\/suitefinder|(?:www\.)?suitefinder\.net|stag(?:e|ing)(?:wp)?\.suitefinder\.net|[a-z0-9-]+\.wpengine\.com)`;
const FILES = new RegExp(`${SITES}(?=\\/wp-content\\/)`, "gi");
const LINKS = new RegExp(`${SITES}(?=[\\/"'?#<\\s]|$)(?!\\/wp-content\\/)`, "gi");
const EMAIL = /[a-z0-9._%+-]+@(?!suitefinder\.net\b|example\.com\b)[a-z0-9.-]+\.[a-z]{2,}/gi;
// contact details and account data of locations and brands
const PRIVATE_KEY = /e-?mail|phone|mobile|contact|password|passw|token|secret|stripe|customer|card|_edit_lock|_edit_last/i;

/** Pictures come from the staging website, other links of the WordPress site become relative, addresses are replaced. */
export function cleanText(value) {
  const moved = value.replace(FILES, PICTURES);
  return moved.replace(LINKS, "").replace(EMAIL, "demo@example.com");
}

function deep(value) {
  if (typeof value === "string") return cleanText(value);
  if (Array.isArray(value)) return value.map(deep);
  if (value && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, deep(item)]));
  return value; // numbers, dates, database types
}

const withoutPrivate = (meta = {}) => Object.fromEntries(Object.entries(meta).filter(([key]) => !PRIVATE_KEY.test(key)));

export function cleaner() {
  const doc = (item) => {
    const copy = deep(item);
    delete copy._syncRun;
    delete copy.password;
    return copy;
  };
  return {
    doc,
    brand: (item) => doc({ ...item, meta: withoutPrivate(item.meta) }),
    location: (item) => {
      const copy = doc({ ...item, meta: withoutPrivate(item.meta) });
      copy.meta.owner_email = "demo.lead@example.com"; // tour requests of locations that have not joined go here
      return copy;
    },
    media: (item) => {
      const copy = doc(item);
      const file = String([copy.meta?._wp_attached_file].flat()[0] ?? "");
      if (file && !/^https?:/i.test(file)) copy.meta._wp_attached_file = `${PICTURES}/wp-content/uploads/${file}`;
      return copy;
    },
  };
}
