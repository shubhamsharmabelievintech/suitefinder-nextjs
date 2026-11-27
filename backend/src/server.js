import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { connectMongoDB, disconnectMongoDB } from "./db/mongo.js";

const config = loadEnv();
const server = createApp(config).listen(config.port, config.host, (error) => {
  if (error) {
    console.error(`Could not listen on ${config.host}:${config.port}:`, error.message);
    process.exit(1);
  }
  console.log(`SuiteFinder API on http://${config.host}:${config.port}`);
});

// Next.js forwards requests over kept-open connections; closing them early would break some of those requests.
server.keepAliveTimeout = 65_000;

// The server starts even when MongoDB is down; requests try again (see db/mongo.js).
connectMongoDB().then(
  () => console.log("MongoDB connected"),
  (error) => console.error("MongoDB is not reachable yet:", error.message),
);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    server.close(async () => {
      await disconnectMongoDB();
      process.exit(0);
    });
  });
}
