import { HttpError } from "../utils/errors.js";

export const notFound = (_req, res) => res.status(404).json({ error: "Not found" });

/** Sets the answer of a route for unexpected errors (database or WordPress down). Details only go to the log. */
export const onError = (body) => (_req, res, next) => {
  res.locals.errorBody = body;
  next();
};

// eslint-disable-next-line no-unused-vars -- Express recognises error handlers by their four parameters
export function errorHandler(error, req, res, next) {
  if (error instanceof HttpError) return res.status(error.status).json(error.body);
  if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: "Invalid request" });
  console.error(`[${req.method} ${req.path}]`, error.message);
  return res.status(502).json(res.locals.errorBody ?? { error: "Unavailable" });
}
