const { MongoClient } = require('mongodb');

async function connectDatabase(uri, databaseName) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 9000 });
  try {
    await client.connect();
    const db = client.db(databaseName);
    await db.command({ ping: 1 });
    return { client, db };
  } catch (error) {
    await client.close();
    throw error;
  }
}

async function ensureIndexes(db) {
  const indexes = {
    users: [{ key: { email: 1 }, unique: true }, { key: { role: 1, name: 1 } }],
    incidents: [{ key: { createdAt: -1, _id: -1 } }, { key: { status: 1, severity: 1, createdAt: -1 } }],
    services: [{ key: { name: 1, environment: 1 }, unique: true }, { key: { createdAt: -1 } }],
    deployments: [{ key: { deployedAt: -1, _id: -1 } }, { key: { environment: 1, status: 1, deployedAt: -1 } }],
    resources: [{ key: { createdAt: -1, _id: -1 } }, { key: { type: 1, environment: 1 } }],
    activity_logs: [{ key: { createdAt: -1, _id: -1 } }, { key: { entityType: 1, createdAt: -1 } }],
  };
  for (const [name, definitions] of Object.entries(indexes)) {
    const seedIndex = name === 'users' ? [] : [{
      key: { seedKey: 1 }, unique: true, partialFilterExpression: { seedKey: { $type: 'string' } },
    }];
    await db.collection(name).createIndexes([...definitions, ...seedIndex]);
  }
}

module.exports = { connectDatabase, ensureIndexes };
