import { Router } from "express";
import * as notifications from "../controllers/notification.controller.js";
import { onError } from "../middleware/errors.js";
import { requireMongoAuth } from "../middleware/session.js";

const router = Router();
router.get("/", requireMongoAuth, onError({ message: "Something went wrong!! Please try again!" }), notifications.list);

export default router;
