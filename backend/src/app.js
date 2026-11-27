import express from "express";
import { errorHandler, notFound } from "./middleware/errors.js";
import { securityHeaders } from "./middleware/security.js";
import { createRoutes } from "./routes/index.js";

export function createApp(config) {
  const app = express();
  app.disable("x-powered-by");
  app.set("etag", false); // answers are never cached
  app.set("trust proxy", "loopback"); // the visitor address is taken from the Next.js server in front
  app.set("config", config);
  app.use(securityHeaders);
  app.use("/api", createRoutes(config));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
