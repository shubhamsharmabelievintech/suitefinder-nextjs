import { collection, metaText } from "../shared.js";

// Current prices of the location subscriptions (getStandardSubscriptionId / getSuitefinderFaveSubscriptionId).

const NAMES = { standard: "smm", fave: "sff" };

export async function readPlans() {
  const docs = await (await collection("plans"))
    .find({ status: "publish", "meta.user_type": /^location$/i, "meta.subscription_type": "new", "meta.subscription_name": { $in: Object.values(NAMES) } })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();
  return Object.fromEntries(
    Object.entries(NAMES).map(([key, name]) => {
      const plan = docs.find((doc) => metaText(doc.meta.subscription_name) === name);
      if (!plan) throw new Error(`The subscription plan "${name}" is missing in MongoDB. Run: npm run migrate`);
      return [key, { monthly: metaText(plan.meta.subscription_price), annual: metaText(plan.meta.subscription_annual_price) }];
    }),
  );
}
