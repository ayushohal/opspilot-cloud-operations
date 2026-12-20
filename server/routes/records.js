const { Router } = require('express');
const { allow } = require('../middleware/auth');
const { listRecords, findRecord } = require('../repositories/records');
const { recordActivity, transact } = require('../services/activity');
const { HttpError, validate, send, objectId } = require('../utils/http');
const schemas = require('../validators/schemas');

const operations = {
  incidents: {
    form: schemas.incident, entity: 'incident', write: ['admin', 'engineer'], mutable: true,
    list: { searchFields: ['title', 'description', 'serviceName'], filters: { status: schemas.incidentStatuses, severity: schemas.severities } },
  },
  services: {
    form: schemas.service, entity: 'service', write: ['admin'], mutable: true,
    list: { searchFields: ['name', 'owner'], filters: { status: schemas.serviceStatuses, environment: schemas.environments } },
  },
  deployments: {
    form: schemas.deployment, entity: 'deployment', write: ['admin'],
    list: { date: 'deployedAt', searchFields: ['serviceName', 'version', 'deployedBy'], filters: { status: schemas.deploymentStatuses, environment: schemas.environments } },
  },
  resources: {
    form: schemas.resource, entity: 'resource', write: ['admin'],
    list: { searchFields: ['name', 'region'], filters: { type: schemas.resourceTypes, environment: schemas.environments } },
  },
};

async function resourceSummary(collection) {
  const byType = await collection.aggregate([
    { $group: { _id: '$type', count: { $sum: 1 }, cost: { $sum: '$monthlyCost' } } },
    { $sort: { count: -1, _id: 1 } },
  ]).toArray();
  return { byType, monthlyCost: byType.reduce((total, item) => total + item.cost, 0) };
}

async function populateFields(db, name, input, actor, session) {
  const fields = { ...input };
  if (Object.hasOwn(input, 'serviceId')) {
    fields.serviceId = input.serviceId ? objectId(input.serviceId) : null;
    const service = fields.serviceId && await db.collection('services').findOne({ _id: fields.serviceId }, { session });
    if (fields.serviceId && !service) throw new HttpError(400, 'Select an existing service');
    fields.serviceName = service?.name ?? null;
  }
  if (Object.hasOwn(input, 'assignedTo')) {
    fields.assignedTo = input.assignedTo ? objectId(input.assignedTo) : null;
    const assignee = fields.assignedTo && await db.collection('users').findOne({
      _id: fields.assignedTo, role: { $in: ['admin', 'engineer'] },
    }, { session, projection: { name: 1 } });
    if (fields.assignedTo && !assignee) throw new HttpError(400, 'Select an engineer or administrator');
    fields.assignedName = assignee?.name ?? null;
  }
  if (name === 'deployments') Object.assign(fields, { deployedAt: new Date(), deployedBy: actor.name, deployedById: actor._id });
  if (name === 'resources') Object.assign(fields, { simulated: true, monthlyCost: Math.round(fields.monthlyCost * 100) / 100 });
  return fields;
}

function recordRoutes({ db, client }, name) {
  const router = Router();
  const { form, entity, write, list, mutable } = operations[name];
  const records = db.collection(name);
  const projection = { seedKey: 0 };
  if (name === 'services') {
    router.get('/options', async (req, res) => send(res, await records.find({}, {
      projection: { name: 1, environment: 1 },
    }).sort({ name: 1, environment: 1 }).toArray()));
  }
  router.get('/', async (req, res) => {
    const result = await listRecords(records, req.query, { ...list, projection });
    if (name === 'resources') result.summary = await resourceSummary(records);
    send(res, result);
  });
  router.get('/:id', async (req, res) => send(res, await findRecord(records, req.params.id, { projection })));
  router.post('/', allow(...write), async (req, res) => {
    const input = validate(form, req.body);
    const record = await transact(client, async session => {
      const now = new Date();
      const document = { ...await populateFields(db, name, input, req.user, session), createdAt: now, updatedAt: now };
      const { insertedId } = await records.insertOne(document, { session });
      document._id = insertedId;
      await recordActivity(db, req.user, `Created ${entity}`, entity, document, session);
      return document;
    });
    send(res, record, 201);
  });
  if (mutable) {
    router.patch('/:id', allow(...write), async (req, res) => {
      const input = validate(schemas.patch(form), req.body);
      const record = await transact(client, async session => {
        const existing = await findRecord(records, req.params.id, { session, projection });
        const fields = await populateFields(db, name, input, req.user, session);
        const updated = await records.findOneAndUpdate({ _id: existing._id }, {
          $set: { ...fields, updatedAt: new Date() },
        }, { returnDocument: 'after', session, projection });
        const action = name === 'incidents' && existing.status !== 'Resolved' && updated.status === 'Resolved'
          ? 'Resolved incident' : `Updated ${entity}`;
        await recordActivity(db, req.user, action, entity, updated, session);
        return updated;
      });
      send(res, record);
    });
    router.delete('/:id', allow('admin'), async (req, res) => {
      const id = objectId(req.params.id);
      await transact(client, async session => {
        const record = await records.findOneAndDelete({ _id: id }, { session });
        if (!record) throw new HttpError(404, 'Record unavailable');
        await recordActivity(db, req.user, `Deleted ${entity}`, entity, record, session);
      });
      res.sendStatus(204);
    });
  }
  return router;
}

module.exports = { recordRoutes };
