// Copies the local WordPress MySQL data into MongoDB. Safe to run again: documents are replaced by their
// WordPress ID, and documents that disappeared from WordPress are removed.
//
//   npm run migrate        (needs local MySQL and MongoDB to be running)
//
// Collections listed in owned.json are now written by the new application and are never touched here.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const here = (file) => fileURLToPath(new URL(file, import.meta.url));
const { Decimal128 } = mongoose.mongo;
const BATCH = 1000;

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set (backend/.env).");
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(uri)) throw new Error("Refusing: this script only writes to a local MongoDB.");

const owned = new Set(JSON.parse(readFileSync(here("./owned.json"), "utf8")));

// {"$date": "..."} and {"$dec": "..."} come from the exporter.
function revive(_key, value) {
  if (value && typeof value === "object") {
    if (typeof value.$date === "string") {
      const date = new Date(value.$date);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    if (typeof value.$dec === "string") return Decimal128.fromString(value.$dec);
  }
  return value;
}

await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
const db = mongoose.connection.db;
const run = new Date().toISOString();
const buffers = new Map();
const written = new Map();

// Single documents the application created or changed (new users, changed passwords, follows, messages, tour
// requests...) are marked "appOwned"; copied records it deleted are listed in "appDeletions". Both are kept.
const appOwned = new Map(); // collection -> Set of ids
const kept = new Map(); // collection -> number of WordPress records not copied because of that
const APP_WRITES = ["users", "userCredentials", "savedLocations", "tourRequests", "messages", "activities", "notifications", "recentlyViewed", "locations", "payment"];
for (const name of APP_WRITES) {
  const docs = await db.collection(name).find({ appOwned: true }, { projection: { _id: 1 } }).toArray();
  appOwned.set(name, new Set(docs.map((doc) => doc._id)));
}
for (const { collection: name, recordId } of await db.collection("appDeletions").find().toArray()) {
  if (!appOwned.has(name)) appOwned.set(name, new Set());
  appOwned.get(name).add(recordId);
}

async function flush(name) {
  const docs = buffers.get(name);
  if (!docs?.length) return;
  buffers.set(name, []);
  await db.collection(name).bulkWrite(
    docs.map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })),
    { ordered: false },
  );
  written.set(name, (written.get(name) ?? 0) + docs.length);
}

const php = spawn(process.env.PHP_BIN || "C:/xampp/php/php.exe", [here("./export-wordpress.php")], { stdio: ["ignore", "pipe", "inherit"] });
const exited = new Promise((resolve, reject) => php.on("error", reject).on("close", resolve));

let end = null;
for await (const line of createInterface({ input: php.stdout, crlfDelay: Infinity })) {
  if (!line.startsWith("{")) throw new Error(`Unexpected output from the exporter: ${line.slice(0, 200)}`);
  const message = JSON.parse(line, revive);
  if (message.end) {
    end = message.end;
    continue;
  }
  const { c: name, d: doc } = message;
  if (owned.has(name)) continue;
  if (appOwned.get(name)?.has(doc._id)) {
    kept.set(name, (kept.get(name) ?? 0) + 1);
    continue;
  }
  doc._syncRun = run;
  if (!buffers.has(name)) buffers.set(name, []);
  buffers.get(name).push(doc);
  if (buffers.get(name).length >= BATCH) await flush(name);
}
const code = await exited;
if (code !== 0 || !end) {
  await mongoose.disconnect();
  throw new Error(`Export did not finish (exit code ${code}). Nothing was deleted.`);
}
for (const name of buffers.keys()) await flush(name);

// Remove documents that came from an earlier run and no longer exist in WordPress.
let removed = 0;
for (const name of Object.keys(end.expected)) {
  if (owned.has(name)) continue;
  await db.createCollection(name).catch((error) => {
    if (error.codeName !== "NamespaceExists") throw error;
  });
  removed += (await db.collection(name).deleteMany({ _syncRun: { $exists: true, $ne: run } })).deletedCount;
}

const INDEXES = {
  users: [{ email: 1 }, { roles: 1 }, { "meta.location_id": 1 }],
  locations: [{ slug: 1 }, { status: 1, "terms.market.termId": 1 }, { "meta.user_claim_id": 1 }],
  brands: [{ slug: 1 }],
  articles: [{ slug: 1 }],
  pages: [{ slug: 1 }],
  geoPages: [{ slug: 1 }],
  terms: [{ taxonomy: 1, slug: 1 }, { termId: 1 }],
  messages: [{ from_user_id: 1 }, { to_user_id: 1 }, { location_id: 1 }],
  payment: [{ user_id: 1 }, { location_id: 1 }],
  recurringPayment: [{ payment_id: 1 }],
  tourRequests: [{ location_id: 1 }, { user_id: 1 }],
  savedLocations: [{ user_id: 1 }, { location_id: 1 }],
  activities: [{ location_id: 1 }],
  recentlyViewed: [{ user_id: 1 }, { location_id: 1 }],
  townName: [{ zip_code: 1 }],
  marketRecord: [{ zip: 1 }],
  shortUrls: [{ short_code: 1 }],
};
for (const [name, list] of Object.entries(INDEXES)) {
  if (!(name in end.expected)) continue;
  for (const keys of list) await db.collection(name).createIndex(keys);
}

// Verify: MongoDB count must equal the MySQL count.
const report = [];
let mismatches = 0;
for (const name of Object.keys(end.expected).sort()) {
  if (owned.has(name)) continue;
  const mongo = (await db.collection(name).countDocuments({ _syncRun: run })) + (kept.get(name) ?? 0);
  const mysql = end.mysql[name] ?? end.expected[name]; // settings and credentials have no 1:1 MySQL count
  if (mongo !== mysql) mismatches++;
  report.push({ collection: name, mysql, mongodb: mongo, ok: mongo === mysql ? "yes" : "NO" });
}
console.table(report);
console.log("Not copied (on purpose):", end.skipped);
if (kept.size) console.log("Kept as changed by the application:", Object.fromEntries(kept));
if (owned.size) console.log("Left untouched (owned by the new app):", [...owned]);

const total = [...written.values()].reduce((a, b) => a + b, 0);
await db.collection("migrationRuns").insertOne({ run, finishedAt: new Date(), written: total, removed, mismatches, collections: report, skipped: end.skipped });
console.log(`Done: ${total} documents written, ${removed} removed, ${mismatches} count mismatches.`);
await mongoose.disconnect();
process.exit(mismatches ? 1 : 0);
