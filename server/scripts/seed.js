const bcrypt = require('bcryptjs');
const { loadConfig } = require('../config/env');
const { connectDatabase, ensureIndexes } = require('../config/database');
const { register } = require('../validators/schemas');
const { validate, HttpError } = require('../utils/http');
const { transact } = require('../services/activity');

const daysAgo = days => new Date(Date.now() - days * 86400000);
const services = [
  ['API Gateway', 'Production', 'Healthy', 'Platform', 'Routes customer requests to internal services.'],
  ['Payments API', 'Production', 'Degraded', 'Payments', 'Processes card payments and handles reconciliation.'],
  ['Event Pipeline', 'Production', 'Healthy', 'Data Platform', 'Streams operational events to downstream consumers.'],
  ['Identity Service', 'Staging', 'Healthy', 'Platform', 'Handles application identity and session verification.'],
  ['Search Indexer', 'Development', 'Down', 'Discovery', 'Builds the product search index from catalog events.'],
];
const incidents = [
  ['Elevated payment authorization errors', 1, 'Critical', 'Investigating', 0.1, 'Retry volume increased after a payment provider timeout. Check the provider response distribution.'],
  ['Gateway p95 latency above threshold', 0, 'High', 'Monitoring', 0.4, 'Traffic has normalized since the connection pool rollback. Monitor latency during the next peak.'],
  ['Search indexing queue stalled', 4, 'Medium', 'Open', 0.9, 'The indexing worker stopped acknowledging queued jobs in development.'],
  ['Duplicate stream events', 2, 'Low', 'Resolved', 1.6, 'A replay duplicated events after a broker reconnect.', 'Updated replay checkpoint handling and verified consumers caught up.'],
  ['Staging token refresh failures', 3, 'High', 'Resolved', 2.2, 'Refresh tokens were rejected after a key rotation.', 'Restored the previous verification key during the rotation window.'],
  ['Payments webhook delivery retries', 1, 'Medium', 'Open', 2.5, 'Delivery latency increased for one webhook subscriber.'],
];
const deployments = [
  [0, 'v2.18.0', 'Successful', 0.2], [1, 'v1.42.2', 'Failed', 0.5],
  [3, 'v3.4.0-rc.1', 'In Progress', 0.8], [2, 'v1.16.0', 'Successful', 1.4],
];
const resources = [
  ['gateway-worker-01', 'Virtual machine', 'Production', 'us-east-1', 'Running', 71.40],
  ['payments-primary', 'Database', 'Production', 'us-east-1', 'Available', 184.20],
  ['ops-archive', 'Storage bucket', 'Production', 'eu-west-1', 'Available', 24.65],
  ['platform-vpc', 'Network', 'Production', 'us-east-1', 'Available', 36.00],
  ['stage-identity-01', 'Virtual machine', 'Staging', 'eu-west-1', 'Running', 42.80],
  ['dev-search', 'Database', 'Development', 'ap-south-1', 'Stopped', 18.95],
];

async function seedDatabase({ db, client }, credentials) {
  const { password, ...identity } = validate(register, credentials);
  const passwordHash = await bcrypt.hash(password, 12);
  await transact(client, async session => {
    const options = { session };
    const now = new Date();
    const users = db.collection('users');
    const admin = await users.findOneAndUpdate({ email: identity.email }, {
      $setOnInsert: { ...identity, passwordHash, role: 'admin', createdAt: now },
    }, { ...options, returnDocument: 'after', upsert: true });
    if (admin.role !== 'admin') throw new HttpError(409, 'Seed email already belongs to a non-admin account');
    async function put(collection, key, fields, createdAt = now) {
      return db.collection(collection).findOneAndUpdate({ seedKey: key }, {
        $setOnInsert: { ...fields, createdAt, updatedAt: createdAt },
      }, { ...options, returnDocument: 'after', upsert: true });
    }
    const serviceRecords = [];
    for (const [index, [name, environment, status, owner, description]] of services.entries()) {
      serviceRecords.push(await put('services', `service-${index}`, { name, environment, status, owner, description, endpoint: '' }, daysAgo(10 - index)));
    }
    async function activity(key, action, entityType, entity, date) {
      await put('activity_logs', key, {
        actorId: admin._id, actorName: admin.name, action, entityType, entityId: entity._id,
        entityName: entity.title ?? entity.name ?? entity.serviceName,
      }, date);
    }
    for (const [index, [title, related, severity, status, age, description, resolutionNotes = '']] of incidents.entries()) {
      const service = serviceRecords[related];
      const date = daysAgo(age);
      const incident = await put('incidents', `incident-${index}`, {
        title, description, severity, status, resolutionNotes, serviceId: service._id, serviceName: service.name,
        assignedTo: admin._id, assignedName: admin.name,
      }, date);
      await activity(`activity-incident-${index}`, 'Added demonstration incident', 'incident', incident, date);
    }
    for (const [index, [related, version, status, age]] of deployments.entries()) {
      const service = serviceRecords[related];
      const date = daysAgo(age);
      const deployment = await put('deployments', `deployment-${index}`, {
        serviceId: service._id, serviceName: service.name, environment: service.environment,
        deployedBy: admin.name, deployedById: admin._id, deployedAt: date, version, status, description: 'Demonstration deployment record.',
      }, date);
      await activity(`activity-deployment-${index}`, 'Added demonstration deployment', 'deployment', deployment, date);
    }
    for (const [index, [name, type, environment, region, status, monthlyCost]] of resources.entries()) {
      await put('resources', `resource-${index}`, { name, type, environment, region, status, monthlyCost, simulated: true });
    }
  });
}

async function main() {
  const config = loadConfig();
  const credentials = {
    name: 'OpsPilot Admin', email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD,
  };
  try {
    validate(register, credentials);
  } catch {
    console.error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (10 characters minimum, 72 UTF-8 bytes maximum).');
    process.exitCode = 1;
    return;
  }
  const connection = await connectDatabase(config.uri, config.databaseName);
  try {
    await ensureIndexes(connection.db);
    await seedDatabase(connection, credentials);
    console.log('Demonstration data is ready. Existing records and admin passwords were preserved.');
  } finally {
    await connection.client.close();
  }
}

if (require.main === module) main().catch(error => {
  console.error('Seed failed:', error instanceof HttpError ? error.message : error.name, error.code || '');
  process.exitCode = 1;
});

module.exports = { seedDatabase };
