// The few Stripe calls of location registration, over Stripe's HTTP interface. Card details never reach this
// server: the browser hands them to Stripe (Stripe.js) and sends only the ID of the payment method.
//
// Settings: STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY. While MAIL_MODE=outbox (test and demo mode) live keys are
// refused, so no real money can be taken there.

const API = "https://api.stripe.com";
const VERSION = "2024-06-20"; // answers of this version are read by the registration

const setting = (name) => process.env[name]?.trim() ?? "";

/** The publishable key when payments can be taken, otherwise null. */
export function publishableKey() {
  const secret = setting("STRIPE_SECRET_KEY");
  const publishable = setting("STRIPE_PUBLISHABLE_KEY");
  if (!/^(sk|rk)_(test|live)_/.test(secret) || !/^pk_(test|live)_/.test(publishable)) return null;
  const live = secret.includes("_live_");
  if (live !== publishable.includes("_live_")) return null;
  if (live && process.env.MAIL_MODE === "outbox") return null;
  return publishable;
}

const baseUrl = () => (process.env.NODE_ENV === "test" && process.env.STRIPE_API_URL) || API;

/** { a: { b: [1] } } -> a[b][0]=1, the form Stripe expects. Empty values are left out. */
function form(value, name = "", out = new URLSearchParams()) {
  if (value !== null && typeof value === "object") {
    for (const [field, item] of Object.entries(value)) form(item, name ? `${name}[${field}]` : field, out);
  } else if (value !== undefined && value !== null && value !== "") out.append(name, String(value));
  return out;
}

export class StripeError extends Error {
  constructor(message, { card = false } = {}) {
    super(message);
    this.card = card; // a message about the visitor's card, safe to show
  }
}

export async function stripe(method, path, data, { idempotencyKey } = {}) {
  const query = method === "GET" && data ? `?${form(data)}` : "";
  const response = await fetch(`${baseUrl()}/v1/${path}${query}`, {
    method,
    headers: {
      Authorization: `Bearer ${setting("STRIPE_SECRET_KEY")}`,
      "Stripe-Version": VERSION,
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "POST" ? form(data ?? {}) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = body.error ?? {};
    throw new StripeError(error.message || `Stripe answered ${response.status}`, { card: error.type === "card_error" });
  }
  return body;
}
