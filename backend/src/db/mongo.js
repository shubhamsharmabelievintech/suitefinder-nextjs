import mongoose from "mongoose";

// Cache the connection on globalThis so dev hot reloads reuse it instead of opening new connections.
const cache = globalThis.__mongooseCache ?? (globalThis.__mongooseCache = { conn: null, promise: null });

export async function disconnectMongoDB() {
  if (!cache.conn && !cache.promise) return;
  cache.conn = null;
  cache.promise = null;
  await mongoose.disconnect();
}

export async function connectMongoDB() {
  if (cache.conn) return cache.conn;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add it to backend/.env (see .env.example).");
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, { bufferCommands: false, serverSelectionTimeoutMS: 10000 })
      .catch((error) => {
        cache.promise = null; // allow a later request to retry
        throw error;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
