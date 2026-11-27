// Shows the latest e-mails and SMS of the local test outbox:  npm run mail
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI || "";
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(uri)) throw new Error("Only for a local MongoDB.");
await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
const messages = await mongoose.connection.db.collection("mailOutbox").find().sort({ createdAt: -1 }).limit(5).toArray();
if (!messages.length) console.log("The outbox is empty.");
for (const message of messages.reverse()) {
  console.log(`\n--- ${message.createdAt.toLocaleString()} | ${message.channel} to ${message.to}\n${message.subject}\n${message.text}`);
}
await mongoose.disconnect();
