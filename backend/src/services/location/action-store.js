import { collection, metaText } from "../shared.js";

// Writes of the new application. New records get IDs from 1,000,000,000 and "appOwned", and records copied from
// WordPress that the application deletes are noted in "appDeletions", so that `npm run migrate` keeps both.

const FIRST_ID = 1_000_000_000;
const DEFAULT_CREDITS = 20;

export async function insert(name, doc) {
  const counters = await collection("counters");
  const counter = await counters.findOneAndUpdate({ _id: name }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  const now = new Date();
  const record = { _id: FIRST_ID + counter.value, created_at: now, updated_at: now, ...doc, appOwned: true };
  await (await collection(name)).insertOne(record);
  return record;
}

export async function remove(name, filter) {
  const records = await collection(name);
  const docs = await records.find(filter, { projection: { _id: 1, appOwned: 1 } }).toArray();
  const copied = docs.filter((doc) => !doc.appOwned);
  if (copied.length) {
    await (await collection("appDeletions")).bulkWrite(
      copied.map((doc) => ({ updateOne: { filter: { _id: `${name}:${doc._id}` }, update: { $set: { collection: name, recordId: doc._id } }, upsert: true } })),
    );
  }
  await records.deleteMany({ _id: { $in: docs.map((doc) => doc._id) } });
  return docs.map((doc) => doc._id);
}

/**
 * Takes one of the professional's monthly credits (20 when never set). False when none is left. The balance is kept
 * in "appUserState": changing the copied user would stop later updates of that user from WordPress.
 */
export async function takeCredit(user) {
  const states = await collection("appUserState");
  const stored = metaText(user.meta?.credits);
  const start = stored === "" ? DEFAULT_CREDITS : parseInt(stored, 10) || 0;
  await states.updateOne({ _id: user._id, credits: { $exists: false } }, { $set: { credits: start } }, { upsert: true }).catch((error) => {
    if (error.code !== 11000) throw error; // the balance already exists
  });
  const result = await states.updateOne({ _id: user._id, credits: { $ne: 0 } }, { $inc: { credits: -1 }, $set: { profCompleted: "no" } });
  return result.modifiedCount === 1;
}
