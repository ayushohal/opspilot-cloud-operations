const { Router } = require('express');
const bcrypt = require('bcryptjs');
const { allow, startSession, endSession, publicUser, publicFields } = require('../middleware/auth');
const { recordActivity, transact } = require('../services/activity');
const { listRecords } = require('../repositories/records');
const { send, validate, objectId, HttpError } = require('../utils/http');
const schemas = require('../validators/schemas');

const fallbackHash = bcrypt.hashSync('unused account timing value', 12);

function authRoutes({ db, client, config, authenticate }) {
  const router = Router();
  const users = db.collection('users');
  router.post('/register', async (req, res) => {
    const { password, ...input } = validate(schemas.register, req.body);
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await transact(client, async session => {
      const record = { ...input, passwordHash, role: 'viewer', createdAt: new Date() };
      const { insertedId } = await users.insertOne(record, { session });
      record._id = insertedId;
      await recordActivity(db, record, 'Registered account', 'user', record, session);
      return record;
    });
    startSession(res, user, config);
    send(res, publicUser(user), 201);
  });
  router.post('/login', async (req, res) => {
    const { email, password } = validate(schemas.login, req.body);
    const user = await users.findOne({ email });
    const matches = await bcrypt.compare(password, user?.passwordHash ?? fallbackHash);
    if (!user || !matches) throw new HttpError(401, 'Email or password is incorrect');
    startSession(res, user, config);
    send(res, publicUser(user));
  });
  router.get('/me', authenticate, (req, res) => send(res, req.user));
  router.post('/logout', (req, res) => {
    endSession(res, config);
    res.sendStatus(204);
  });
  return router;
}

function userRoutes({ db, client }) {
  const router = Router();
  const users = db.collection('users');
  router.get('/assignable', allow('admin', 'engineer'), async (req, res) => {
    const people = await users.find({ role: { $in: ['admin', 'engineer'] } }, {
      projection: { name: 1, role: 1 },
    }).sort({ name: 1, _id: 1 }).toArray();
    send(res, people);
  });
  router.use(allow('admin'));
  router.get('/', async (req, res) => send(res, await listRecords(users, req.query, {
    searchFields: ['name', 'email'], projection: publicFields,
  })));
  router.patch('/:id', async (req, res) => {
    const id = objectId(req.params.id);
    const { role } = validate(schemas.role, req.body);
    if (id.equals(req.user._id)) throw new HttpError(400, 'You cannot change your own role');
    const user = await transact(client, async session => {
      const updated = await users.findOneAndUpdate({ _id: id }, { $set: { role, updatedAt: new Date() } }, {
        session, returnDocument: 'after', projection: publicFields,
      });
      if (!updated) throw new HttpError(404, 'Record unavailable');
      await recordActivity(db, req.user, `Changed role to ${role}`, 'user', updated, session);
      return updated;
    });
    send(res, user);
  });
  return router;
}

module.exports = { authRoutes, userRoutes };
