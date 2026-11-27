import { Router } from "express";
import * as home from "../controllers/home.controller.js";

const router = Router();
router.get("/pages/layout", home.layout);
router.get("/pages/home", home.home);
router.get("/pages/plans", home.plans);
router.get("/nearby", home.nearby);
router.get("/location", home.visitorLocation);
router.get("/markets", home.markets);

export default router;
