import { collection } from "../shared.js";

// Test mode: no e-mail or SMS leaves this computer. Messages are kept for one day in "mailOutbox" and read with
// `npm run mail`. Before going live, replace the body of send() with the real mail and SMS services.

let indexed;
export async function send({ channel = "email", to, subject, text }) {
  if (process.env.MAIL_MODE !== "outbox") throw new Error("No mail service is configured (MAIL_MODE).");
  const outbox = await collection("mailOutbox");
  indexed ??= outbox.createIndex({ createdAt: 1 }, { expireAfterSeconds: 86400 }).catch(() => (indexed = null));
  await indexed;
  await outbox.insertOne({ channel, to, subject, text, createdAt: new Date() });
}
