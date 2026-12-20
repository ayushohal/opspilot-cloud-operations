const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const dotenv = require('dotenv');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { connectDatabase, ensureIndexes } = require('../config/database');
const { createApp } = require('../app');
const { seedDatabase } = require('../scripts/seed');

dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });
const uri = process.env.TEST_MONGODB_URI ||
  (process.env.OPSPILOT_TEST_USE_DEV_CLUSTER === '1' ? process.env.MONGODB_URI : '');

async function connectTestDatabase(name) {
  try {
    return await connectDatabase(uri, name);
  } catch (error) {
    const code = Number.isInteger(error.code) ? ` ${error.code}` : '';
    throw new Error(`Atlas test connection failed (${error.name}${code})`);
  }
}

test('Atlas API integration and persistence', { timeout: 95000 }, async t => {
  assert.ok(uri, 'Set TEST_MONGODB_URI or opt into a separate database on the development cluster.');
  const name = `opspilot_test_${randomBytes(10).toString('hex')}`;
  assert.match(name, /^opspilot_test_[a-f0-9]{20}$/);
  assert.notEqual(name, process.env.DB_NAME);
  const config = { jwtSecret: randomBytes(32).toString('hex'), clientOrigin: 'http://localhost:5173', secureCookies: false };
  let connection = await connectTestDatabase(name);
  t.after(async () => {
    try { await connection.db.dropDatabase(); }
    finally { await connection.client.close(); }
  });
  await ensureIndexes(connection.db);
  let app = createApp({ ...connection, config, logging: false });
  const adminCredentials = { name: 'Test administrator', email: 'atlas-admin@example.test', password: randomBytes(22).toString('hex') };
  const member = { name: 'Test engineer', email: 'atlas-user@example.test', password: randomBytes(22).toString('hex') };
  const admin = request.agent(app);
  const viewer = request.agent(app);
  let memberId;
  let serviceId;
  let incidentId;
  let deploymentId;
  let resourceId;

  await t.test('seed is repeatable and admin credentials are hashed', async () => {
    await seedDatabase(connection, adminCredentials);
    await seedDatabase(connection, adminCredentials);
    assert.equal(await connection.db.collection('services').countDocuments(), 5);
    assert.equal(await connection.db.collection('incidents').countDocuments(), 6);
    assert.equal(await connection.db.collection('resources').countDocuments(), 6);
    const { passwordHash } = await connection.db.collection('users').findOne({ email: adminCredentials.email });
    assert.ok(passwordHash !== adminCredentials.password, 'The stored value is a hash');
    assert.equal(await bcrypt.compare(adminCredentials.password, passwordHash), true);
    const res = await admin.post('/api/auth/login').send({ email: adminCredentials.email, password: adminCredentials.password }).expect(200);
    assert.equal(res.body.data.role, 'admin');
    assert.match(res.headers['set-cookie'][0], /HttpOnly/);
  });

  await t.test('registration, authentication, duplicate emails and origin restrictions', async () => {
    await request(app).get('/api/incidents').expect(401);
    await viewer.post('/api/auth/login').send({ email: member.email, password: 'bad password' }).expect(401);
    await viewer.post('/api/auth/register').set('Origin', 'https://other.example').send(member).expect(403);
    await viewer.post('/api/auth/register').send({ ...member, role: 'admin' }).expect(400);
    const registered = await viewer.post('/api/auth/register').send(member).expect(201);
    memberId = registered.body.data._id;
    assert.equal(registered.body.data.role, 'viewer');
    assert.equal(registered.body.data.passwordHash, undefined);
    await request(app).post('/api/auth/register').send(member).expect(409);
    await viewer.get('/api/auth/me').expect(200);
  });

  await t.test('role permissions, service CRUD, and live role changes', async () => {
    const service = { name: 'Integration service', description: 'Tests MongoDB CRUD', environment: 'Staging', status: 'Healthy', owner: 'Operations' };
    await viewer.post('/api/services').send(service).expect(403);
    await viewer.post('/api/incidents').send({}).expect(403);
    const created = await admin.post('/api/services').send(service).expect(201);
    serviceId = created.body.data._id;
    await viewer.get(`/api/services/${serviceId}`).expect(200);
    await admin.post('/api/services').send(service).expect(409);
    await admin.patch(`/api/services/${serviceId}`).send({ status: 'Degraded' }).expect(200);
    await viewer.get('/api/users').expect(403);
    await admin.patch(`/api/users/${memberId}`).send({ role: 'engineer' }).expect(200);
    await viewer.get('/api/users/assignable').expect(200);
    await viewer.post('/api/services').send(service).expect(403);
  });

  await t.test('incident CRUD, filters, invalid IDs and activity', async () => {
    await viewer.get('/api/incidents/not-an-id').expect(400);
    await viewer.get('/api/incidents/000000000000000000000000').expect(404);
    await viewer.post('/api/incidents').send({ title: 'Incomplete' }).expect(400);
    const created = await viewer.post('/api/incidents').send({
      title: 'Integration failure', description: 'Atlas-backed incident', status: 'Open',
      severity: 'Critical', assignedTo: memberId, serviceId,
    }).expect(201);
    incidentId = created.body.data._id;
    const result = await viewer.get('/api/incidents?search=Integration&severity=Critical&status=Open&limit=1').expect(200);
    assert.equal(result.body.data.total, 1);
    await viewer.get('/api/incidents?search=%5B').expect(200);
    await viewer.get(`/api/incidents/${incidentId}`).expect(200);
    const resolved = await viewer.patch(`/api/incidents/${incidentId}`).send({ status: 'Resolved', resolutionNotes: 'Restored service.' }).expect(200);
    assert.equal(resolved.body.data.assignedTo, memberId);
    await viewer.delete(`/api/incidents/${incidentId}`).expect(403);
    const activity = await viewer.get('/api/activity?search=Resolved%20incident').expect(200);
    assert.ok(activity.body.data.items.some(item => item.entityId === incidentId));
  });

  await t.test('dashboard and inventory queries reflect committed records', async () => {
    const deployment = await admin.post('/api/deployments').send({
      serviceId, environment: 'Staging', version: 'test-1', status: 'Successful',
    }).expect(201);
    deploymentId = deployment.body.data._id;
    const resource = await admin.post('/api/resources').send({
      name: 'Integration bucket', type: 'Storage bucket', environment: 'Staging', region: 'test-region',
      status: 'Available', monthlyCost: 12.5,
    }).expect(201);
    resourceId = resource.body.data._id;
    const dashboard = await viewer.get('/api/dashboard/stats').expect(200);
    assert.equal(dashboard.body.data.totalIncidents, 7);
    assert.equal(dashboard.body.data.openIncidents, 2);
    assert.equal(dashboard.body.data.resolvedIncidents, 3);
    assert.equal(dashboard.body.data.totalServices, 6);
    assert.equal(dashboard.body.data.degradedServices, 2);
    assert.equal(dashboard.body.data.recentDeployments[0]._id, deploymentId);
    const inventory = await viewer.get('/api/resources?environment=Staging').expect(200);
    assert.equal(inventory.body.data.total, 2);
    assert.ok(inventory.body.data.summary.monthlyCost > 12.5);
  });

  await t.test('fresh connection and app instance read persisted documents', async () => {
    await connection.client.close();
    connection = await connectTestDatabase(name);
    app = createApp({ ...connection, config, logging: false });
    await request(app).get('/api/health').expect(200);
    const persisted = request.agent(app);
    await persisted.post('/api/auth/login').send({ email: adminCredentials.email, password: adminCredentials.password }).expect(200);
    await persisted.get(`/api/incidents/${incidentId}`).expect(200);
    await persisted.get(`/api/deployments/${deploymentId}`).expect(200);
    await persisted.get(`/api/resources/${resourceId}`).expect(200);
    await persisted.delete(`/api/incidents/${incidentId}`).expect(204);
    await persisted.get(`/api/incidents/${incidentId}`).expect(404);
    await persisted.delete(`/api/services/${serviceId}`).expect(204);
    await persisted.get(`/api/services/${serviceId}`).expect(404);
    await persisted.post('/api/auth/logout').expect(204);
    await persisted.get('/api/auth/me').expect(401);
  });
});
