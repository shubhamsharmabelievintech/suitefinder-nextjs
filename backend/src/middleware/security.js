export function securityHeaders(_req, res, next) {
  res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" });
  next();
}

/**
 * Rejects requests that a different website makes with the visitor's browser (CSRF): changing requests must carry
 * the Origin of this website. "refusal" is the JSON answer of the endpoint.
 */
export const sameOrigin = (refusal = { message: "The request was refused." }) =>
  function checkOrigin(req, res, next) {
    const origin = req.get("origin");
    if (origin && req.app.get("config").allowedOrigins.has(origin)) return next();
    return res.status(403).json(refusal);
  };
