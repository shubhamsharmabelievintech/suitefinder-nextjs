import express from "express";

const parse = express.json({ limit: "100kb", type: () => true });

/** JSON body of the request; {} when it is missing or not valid JSON, so every route answers with its own message. */
export function jsonBody(req, res, next) {
  parse(req, res, (error) => {
    if (error && error.type === "entity.too.large") return res.status(413).json({ message: "The request is too large." });
    if (error || !req.body || typeof req.body !== "object") req.body = {};
    return next();
  });
}
