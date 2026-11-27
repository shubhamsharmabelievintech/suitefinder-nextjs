import { Router } from "express";
import * as dashboard from "../controllers/dashboard.controller.js";
import { jsonBody } from "../middleware/body.js";
import { onError } from "../middleware/errors.js";
import { limit } from "../middleware/rate-limit.js";
import { sameOrigin } from "../middleware/security.js";
import { requireMongoAuth, requireProfessional } from "../middleware/session.js";

const router = Router();
const failure = onError({ message: "Something went wrong!! Please try again!" });
const read = [requireMongoAuth, failure, requireProfessional];
const change = [sameOrigin(), requireMongoAuth, failure, requireProfessional, jsonBody];

router.get("/profile", read, dashboard.profile);
router.post("/profile", change, dashboard.saveProfile);
router.post("/profile/phone-code", change, limit("phone-code"), dashboard.phoneCode);
router.post("/deactivate", change, dashboard.deactivateAccount);
router.get("/saved", read, dashboard.saved);
router.get("/salons", read, dashboard.salons);
router.get("/preferences", read, dashboard.preferences);
router.post("/preferences", change, dashboard.updatePreferences);
router.get("/inbox", read, dashboard.inbox);
// opening a conversation marks its messages as read, so it is a changing request
router.post("/inbox/:locationId/open", change, dashboard.thread);
router.post("/inbox/:locationId", change, dashboard.reply);
router.post("/saved/remove", change, dashboard.removeSaved);

export default router;
