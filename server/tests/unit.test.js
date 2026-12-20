const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');
const schemas = require('../validators/schemas');
const { objectId, validate } = require('../utils/http');
const { startSession, publicUser, allow } = require('../middleware/auth');

test('registration normalizes email and does not allow selecting a role', () => {
  const input = { name: ' Engineer ', email: ' TEST@EXAMPLE.COM ', password: 'unique-test-password' };
  assert.equal(validate(schemas.register, input).email, 'test@example.com');
  assert.throws(() => validate(schemas.register, { ...input, role: 'admin' }), { status: 400 });
  assert.throws(() => validate(schemas.register, { ...input, password: '🟣'.repeat(19) }), { status: 400 });
});

test('patch leaves optional values untouched and rejects unexpected fields', () => {
  assert.deepEqual(validate(schemas.patch(schemas.incident), { status: 'Resolved' }), { status: 'Resolved' });
  assert.throws(() => validate(schemas.patch(schemas.incident), {}), { status: 400 });
  assert.throws(() => validate(schemas.patch(schemas.incident), { $set: { severity: 'Critical' } }), { status: 400 });
});

test('request validators reject malformed IDs, bad pagination, and unsafe endpoints', () => {
  assert.throws(() => objectId('invalid'), { status: 400 });
  assert.ok(objectId('67fead0e99adcf85dda47163') instanceof ObjectId);
  assert.throws(() => validate(schemas.pagination, { page: '0' }), { status: 400 });
  assert.throws(() => validate(schemas.patch(schemas.service), { endpoint: 'javascript:alert(1)' }), { status: 400 });
});

test('role guard rejects viewers and permits engineers for incident writes', () => {
  const guard = allow('admin', 'engineer');
  assert.throws(() => guard({ user: { role: 'viewer' } }), { status: 403 });
  let called = false;
  guard({ user: { role: 'engineer' } }, {}, () => { called = true; });
  assert.equal(called, true);
});

test('bcrypt verification and session cookie omit password material', async () => {
  const password = 'unit-test-password';
  const passwordHash = await bcrypt.hash(password, 4);
  assert.notEqual(passwordHash, password);
  assert.equal(await bcrypt.compare(password, passwordHash), true);
  const user = { _id: new ObjectId(), name: 'Test User', role: 'viewer', passwordHash };
  assert.equal(publicUser(user).passwordHash, undefined);
  const config = { jwtSecret: 'isolated-unit-test-signing-secret', secureCookies: true };
  let captured;
  startSession({ cookie: (...args) => { captured = args; } }, user, config);
  const [name, token, options] = captured;
  assert.equal(name, 'opspilot_session');
  assert.deepEqual([options.httpOnly, options.secure, options.sameSite], [true, true, 'lax']);
  const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer: 'opspilot', audience: 'opspilot-web' });
  assert.equal(decoded.sub, user._id.toString());
  assert.equal(decoded.passwordHash, undefined);
});
