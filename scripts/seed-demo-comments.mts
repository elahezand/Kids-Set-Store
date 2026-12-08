import mongoose from "mongoose";
import { createHash } from "node:crypto";

const uri = process.env.MONGO_URI || process.env.MONGO_URL;
if (!uri) throw new Error("Set MONGO_URI or MONGO_URL before seeding comments.");

const samples = [
  "The fabric feels soft and the seams lie flat.",
  "Roomy enough for a layer underneath. I'd check the size chart first.",
  "Easy to move in and comfortable for everyday wear.",
];
const demoUserId = new mongoose.Types.ObjectId("000000000000000000000dec");

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const { db } = mongoose.connection;
  if (!db) throw new Error("MongoDB connection did not expose a database.");
  const products = await db.collection("products").find({ status: "active" }, { projection: { _id: 1 } })
    .sort({ _id: -1 }).limit(8).toArray();
  if (!products.length) throw new Error("No active products found.");

  await db.collection("users").updateOne(
    { _id: demoUserId },
    { $setOnInsert: { name: "Set Kids Demo", username: "setkids-demo-reviewer", role: ["USER"], createdAt: new Date() } },
    { upsert: true }
  );
  for (const [index, product] of products.entries()) {
    const key = createHash("sha256").update(`setkids-demo-review:${product._id}`).digest("hex").slice(0, 24);
    await db.collection("comments").updateOne(
      { _id: new mongoose.Types.ObjectId(key) },
      { $setOnInsert: {
        user: demoUserId, product: product._id, parentId: null, deletedAt: null, status: "approved",
        verifiedPurchase: false, body: `Demo review: ${samples[index % samples.length]}`,
        createdAt: new Date(), updatedAt: new Date(),
      } },
      { upsert: true }
    );
  }
  console.log(`Sample comments available on ${products.length} products in ${db.databaseName}.`);
} finally {
  await mongoose.disconnect();
}
