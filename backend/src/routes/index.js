import { Router } from "express";
import { connectMongoDB } from "../db/mongo.js";
import actionRoutes from "./action.routes.js";
import authRoutes from "./auth.routes.js";
import brandRoutes from "./brand.routes.js";
import contactRoutes from "./contact.routes.js";
import contentRoutes from "./content.routes.js";
import dashboardRoutes from "./dashboard.routes.js";
import homeRoutes from "./home.routes.js";
import listingRoutes from "./listing.routes.js";
import locationRoutes from "./location.routes.js";
import notificationRoutes from "./notification.routes.js";
import registerRoutes from "./register.routes.js";

export function createRoutes() {
  const router = Router();
  router.get("/health", async (_req, res) => {
    try {
      const connection = await connectMongoDB();
      await connection.connection.db.command({ ping: 1 });
      res.json({ ok: true, database: "up" });
    } catch (error) {
      console.error("[health]", error.message);
      res.status(503).json({ ok: false, database: "down" });
    }
  });
  router.use("/auth", authRoutes);
  router.use("/actions", actionRoutes);
  router.use("/brands", brandRoutes);
  router.use("/contact", contactRoutes);
  router.use("/dashboard", dashboardRoutes);
  router.use("/content", contentRoutes);
  router.use("/listing", listingRoutes);
  router.use("/notifications", notificationRoutes);
  router.use("/register", registerRoutes);
  router.use(homeRoutes);
  router.use(locationRoutes);
  return router;
}
