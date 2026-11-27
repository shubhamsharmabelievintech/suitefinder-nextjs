import { Router } from "express";
import * as content from "../controllers/content.controller.js";

const router = Router();
router.get("/:slug", content.show);

export default router;
