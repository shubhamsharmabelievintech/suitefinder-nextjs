// Simple brute force protection (per server process): 10 attempts per key in 10 minutes.
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 10;
const attempts = new Map();

export function tooManyAttempts(key) {
  const entry = attempts.get(key);
  if (!entry || Date.now() - entry.start > WINDOW_MS) return false;
  return entry.count >= LIMIT;
}

export function recordAttempt(key) {
  const now = Date.now();
  if (attempts.size > 5000) attempts.clear();
  const entry = attempts.get(key);
  if (!entry || now - entry.start > WINDOW_MS) attempts.set(key, { start: now, count: 1 });
  else entry.count += 1;
}

export const clearAttempts = (key) => attempts.delete(key);

export const visitorAddress = (req) => req.ip || "local";

/** At most ten requests per visitor and action in ten minutes. */
export const limit = (action, message = "Too many attempts. Please try again in a few minutes.") =>
  function rateLimit(req, res, next) {
    const key = `${action}|${visitorAddress(req)}`;
    if (tooManyAttempts(key)) return res.status(429).json({ message });
    recordAttempt(key);
    return next();
  };
