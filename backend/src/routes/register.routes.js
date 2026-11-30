import { Router } from "express";
import * as register from "../controllers/register.controller.js";
import { jsonBody } from "../middleware/body.js";
import { onError } from "../middleware/errors.js";
import { limit } from "../middleware/rate-limit.js";
import { sameOrigin } from "../middleware/security.js";
import { requireMongoAuth } from "../middleware/session.js";

const router = Router();
const GENERIC = { message: "Something went wrong!! Please try again!" };
const change = (action, { limited = true } = {}) => [sameOrigin(), requireMongoAuth, ...(limited ? [limit(action)] : []), onError(GENERIC), jsonBody];

router.get("/options", requireMongoAuth, onError(GENERIC), register.options);
router.get("/locations", requireMongoAuth, onError(GENERIC), register.locations);
router.post("/email-code", change("register-code"), register.emailCode);
router.post("/email-verify", change("register-verify", { limited: false }), register.emailVerify);
router.post("/change-role", change("register-role"), register.changeRole);
router.post("/checkout", change("register-checkout"), register.checkout);
router.post("/confirm", change("register-confirm"), register.confirm);

export default router;
