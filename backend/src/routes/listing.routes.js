import { Router } from "express";
import * as listing from "../controllers/listing.controller.js";

const router = Router();
router.get("/city-states/:slug", listing.cityState);
router.get("/cities/:slug", listing.city);
router.get("/markets/:slug", listing.market);
router.get("/markets/:id/locations", listing.marketLocations);

export default router;
