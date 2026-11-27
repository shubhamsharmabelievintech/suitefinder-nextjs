import { Router } from "express";
import * as contact from "../controllers/contact.controller.js";
import { jsonBody } from "../middleware/body.js";
import { onError } from "../middleware/errors.js";
import { sameOrigin } from "../middleware/security.js";

const router = Router();
router.post("/", sameOrigin(), onError({ message: "There was an error trying to send your message. Please try again later." }), jsonBody, contact.send);

export default router;
