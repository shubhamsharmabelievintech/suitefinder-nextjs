// Copies the local demo database to the online database of the demo site.
//
//   $env:DEMO_TARGET_URI = Read-Host "Connection string"     (PowerShell; the address contains a password)
//   npm run demo:push
//
// Only "suitefinder_demo" is read, and only a database whose name ends in "_demo" is replaced.
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import mongoose from "mongoose";
import { LOCAL_URI } from "./clean.mjs";

/** Asks in the terminal; with hidden, what is typed is not shown. */
function ask(question, { hidden = false } = {}) {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const input = createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    input.question(question, (answer) => {
      input.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
    muted = hidden;
  });
}

// DEMO_TARGET_URI when set; otherwise the address and the password are asked for, so nothing has to be edited by hand.
let address = (process.env.DEMO_TARGET_URI || "").trim();
if (!address) {
  if (!process.stdin.isTTY) throw new Error("DEMO_TARGET_URI is not set.");
  address = await ask("Paste the connection string from Atlas (Connect > Drivers), then press Enter:\n> ");
  const placeholder = address.match(/<[^<>@/]*password[^<>@/]*>/i)?.[0];
  if (placeholder) {
    const password = await ask("Password of the database user (not shown while typing): ", { hidden: true });
    address = address.replace(placeholder, () => encodeURIComponent(password));
  }
}
if (!/^mongodb(\+srv)?:\/\//.test(address)) throw new Error('The connection string must start with "mongodb+srv://".');

const connect = async (uri) => {
  try {
    return await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 15000 }).asPromise();
  } catch (error) {
    // the message of the driver may repeat the address, which holds the password
    if (/auth/i.test(error.message)) throw new Error("The database refused the login: the user name or the password is wrong (Atlas: Database Access).");
    throw new Error(`Could not connect (${error.name}). Check the address, the password and the network access list.`);
  }
};

const url = new URL(address);
if (!url.pathname.replace("/", "")) url.pathname = "/suitefinder_demo";
const local = await connect(`${LOCAL_URI}/suitefinder_demo`);
const online = await connect(url.toString());
if (!online.name.endsWith("_demo")) throw new Error(`Refusing: the online database "${online.name}" does not end in "_demo".`);

const collections = await local.db.listCollections().toArray();
if (!collections.length) throw new Error('The local demo database is empty. Run "npm run demo:build" first.');

await online.db.dropDatabase();
let total = 0;
for (const { name } of collections) {
  const docs = await local.db.collection(name).find().toArray();
  await online.db.createCollection(name);
  if (docs.length) await online.db.collection(name).insertMany(docs);
  for (const { key, name: index, expireAfterSeconds } of await local.db.collection(name).indexes()) {
    if (index !== "_id_") await online.db.collection(name).createIndex(key, expireAfterSeconds === undefined ? {} : { expireAfterSeconds });
  }
  total += docs.length;
  console.log(`${name}: ${docs.length}`);
}
console.log(`Done: ${total} documents are in the online database "${online.name}".`);
await local.close();
await online.close();
