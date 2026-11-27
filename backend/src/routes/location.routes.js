import { Router } from "express";
import * as location from "../controllers/location.controller.js";

const router = Router();
router.get("/location-pages/:slug", location.page);
router.get("/locations/:id", location.panel);

export default router;
