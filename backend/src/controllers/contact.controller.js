import { recordAttempt, tooManyAttempts, visitorAddress } from "../middleware/rate-limit.js";
import { EMAIL, saveContactMessage } from "../services/contact/contact.js";
import { HttpError } from "../utils/errors.js";
import { text } from "../utils/request.js";

const THANKS = { message: "Thank you, your message has been received." };

export async function send(req, res) {
  const body = req.body;
  const entry = {
    name: text(body.name),
    email: text(body.email),
    subject: text(body.subject),
    message: text(body.message, 5000),
    page: text(body.page, 100),
  };
  if (text(body.website, 10)) return res.json(THANKS); // filled only by bots
  if (!entry.name || !entry.subject || !EMAIL.test(entry.email)) {
    throw new HttpError(400, { message: "One or more fields have an error. Please check and try again." });
  }
  // at most ten messages per address in ten minutes
  const key = `contact|${visitorAddress(req)}`;
  if (tooManyAttempts(key)) throw new HttpError(429, { message: "Too many messages. Please try again in a few minutes." });
  recordAttempt(key);
  await saveContactMessage(entry);
  return res.json(THANKS);
}
