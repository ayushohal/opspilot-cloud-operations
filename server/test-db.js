require("dotenv").config();

const { MongoClient } = require("mongodb");

async function testDatabase() {
  const client = new MongoClient(process.env.MONGODB_URI);

  try {
    await client.connect();

    const db = client.db(process.env.DB_NAME);

    await db.command({ ping: 1 });
    console.log("MongoDB connection successful!");

    const collection = db.collection("_setup_checks");

    const result = await collection.insertOne({
      message: "OpsPilot database setup test",
      createdAt: new Date()
    });

    console.log("Test document inserted:", result.insertedId);

    const document = await collection.findOne({
      _id: result.insertedId
    });

    console.log("Test document retrieved:", document);

    await collection.deleteOne({ _id: result.insertedId });

    console.log("Test document deleted successfully!");
    console.log("MongoDB read/write test passed.");
  } catch (error) {
    console.error("MongoDB test failed:", error.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

testDatabase();