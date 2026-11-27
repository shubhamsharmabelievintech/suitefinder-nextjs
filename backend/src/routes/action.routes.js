import { Router } from "express";
import * as actions from "../controllers/action.controller.js";
import { jsonBody } from "../middleware/body.js";
import { onError } from "../middleware/errors.js";
import { sameOrigin } from "../middleware/security.js";
import { requireMongoAuth } from "../middleware/session.js";

const router = Router();
const checks = [sameOrigin(), requireMongoAuth, onError({ message: "Something went wrong!! Please try again!" }), jsonBody];

for (const name of ["follow", "message", "offer", "tour", "view", "state"]) router.post(`/${name}`, checks, actions[name]);

export default router;
