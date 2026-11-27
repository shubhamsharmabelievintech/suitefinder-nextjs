import { collection } from "../shared.js";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Stores a message of the contact / support form. No e-mail is sent yet: the mail service is part of a later step. */
export async function saveContactMessage(entry) {
  await (await collection("contactMessages")).insertOne({ ...entry, createdAt: new Date(), emailSent: false });
}
