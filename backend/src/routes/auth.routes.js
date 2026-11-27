import { Router } from "express";
import * as auth from "../controllers/auth.controller.js";
import { jsonBody } from "../middleware/body.js";
import { onError } from "../middleware/errors.js";
import { limit } from "../middleware/rate-limit.js";
import { sameOrigin } from "../middleware/security.js";
import { requireMongoAuth } from "../middleware/session.js";

const router = Router();
const GENERIC = "Something went wrong!! Please try again!";
const loginError = { status: "error", issueType: "", message: GENERIC };

/** Checks of the account routes: this website, MongoDB login, a limit per visitor, then the body. */
const account = (action, { limited = true } = {}) => [
  sameOrigin(),
  requireMongoAuth,
  ...(limited ? [limit(action)] : []),
  onError({ message: GENERIC }),
  jsonBody,
];

router.get("/me", onError({ user: null, social: { google: false }, error: "Unavailable" }), auth.me);
router.post("/login", sameOrigin(loginError), onError(loginError), jsonBody, auth.login);
router.post("/logout", sameOrigin({ ok: false }), onError({ ok: false }), auth.logout);

router.get("/signup/options", onError({ message: GENERIC }), auth.options);
router.post("/signup", account("signup"), auth.signup);
router.post("/signup/otp", account("otp"), auth.sendCode);
router.post("/signup/verify", account("otp-check", { limited: false }), auth.checkCode);

router.post("/forgot", account("forgot"), auth.forgot);
router.get("/reset", auth.resetStatus);
router.post("/reset", account("reset"), auth.reset);

export default router;
