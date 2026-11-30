import { randomBytes } from "node:crypto";
import mongoose from "mongoose";

// Tests run against their own database, which is created for each test file and removed afterwards.

const ORIGIN = "http://site.test";

export async function startApi(name) {
  const database = `suitefinder_test_${name}`;
  Object.assign(process.env, {
    MONGODB_URI: `mongodb://127.0.0.1:27017/${database}`,
    SITE_URL: ORIGIN,
    DATA_SOURCE: "mongodb",
    AUTH_SOURCE: "mongodb",
    AUTH_WORDPRESS_BRIDGE: "false",
    MAIL_MODE: "outbox",
    MEDIA_DIR: "",
    OTP_TEST_CODE: "",
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    STRIPE_PUBLISHABLE_KEY: "",
    STRIPE_SECRET_KEY: "",
    WORDPRESS_API_URL: "http://127.0.0.1:9/wp-json", // nothing listens there: tests never reach WordPress
    NODE_ENV: "test",
  });
  const { createApp } = await import("../../src/app.js");
  const { loadEnv } = await import("../../src/config/env.js");
  const { connectMongoDB, disconnectMongoDB } = await import("../../src/db/mongo.js");

  await connectMongoDB();
  const db = mongoose.connection.db;
  if (db.databaseName !== database) throw new Error(`Refusing to use the database ${db.databaseName}`);
  await db.dropDatabase();

  const server = createApp(loadEnv()).listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => server.once("listening", resolve).once("error", reject));
  const base = `http://127.0.0.1:${server.address().port}`;

  let address = 0;
  /** One request. Every call comes from a new visitor address unless "from" is given. */
  async function call(path, { method, body, raw, cookie, origin = ORIGIN, from, headers = {} } = {}) {
    const sends = body !== undefined || raw !== undefined;
    address += 1;
    const response = await fetch(base + path, {
      method: method ?? (sends ? "POST" : "GET"),
      redirect: "manual",
      headers: {
        ...(origin ? { Origin: origin } : {}),
        ...(sends ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        "X-Forwarded-For": from ?? `10.1.${Math.floor(address / 250)}.${(address % 250) + 1}`,
        ...headers,
      },
      body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
    const setCookies = response.headers.getSetCookie();
    return {
      status: response.status,
      headers: response.headers,
      data: await response.json().catch(() => null),
      setCookies,
      session: setCookies.map((value) => value.split(";")[0]).find((value) => /^sf_app_session=./.test(value)) ?? "",
    };
  }

  return {
    db,
    call,
    origin: ORIGIN,
    /** The newest test message to this address or phone number. */
    mail: (to) => db.collection("mailOutbox").find({ to }).sort({ createdAt: -1, _id: -1 }).limit(1).next(),
    async stop() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await db.dropDatabase();
      await disconnectMongoDB();
    },
  };
}

export const newPassword = () => `Aa1!${randomBytes(9).toString("base64url")}`;
