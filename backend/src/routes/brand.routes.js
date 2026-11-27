import { Router } from "express";
import * as brand from "../controllers/brand.controller.js";

const router = Router();
router.get("/:slug", brand.page);
router.get("/:slug/locations", brand.locations);

export default router;
