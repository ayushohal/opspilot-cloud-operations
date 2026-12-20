const { Router } = require('express');
const { listRecords } = require('../repositories/records');
const { send } = require('../utils/http');
const { severities, incidentStatuses, serviceStatuses } = require('../validators/schemas');

async function counts(collection, field, labels) {
  const rows = await collection.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]).toArray();
  const byLabel = new Map(rows.map(row => [row._id, row.count]));
  return labels.map(name => ({ name, count: byLabel.get(name) ?? 0 }));
}

function overviewRoutes(db, authenticate) {
  const router = Router();
  const recent = (name, date = 'createdAt') =>
    db.collection(name).find({}, { projection: { seedKey: 0 } }).sort({ [date]: -1, _id: -1 }).limit(5).toArray();
  router.get('/dashboard/stats', authenticate, async (req, res) => {
    const incidents = db.collection('incidents');
    const [severity, status, services, recentIncidents, recentDeployments, recentActivity] = await Promise.all([
      counts(incidents, 'severity', severities), counts(incidents, 'status', incidentStatuses),
      counts(db.collection('services'), 'status', serviceStatuses), recent('incidents'),
      recent('deployments', 'deployedAt'), recent('activity_logs'),
    ]);
    const value = (list, name) => list.find(row => row.name === name).count;
    const totalIncidents = status.reduce((sum, row) => sum + row.count, 0);
    const resolvedIncidents = value(status, 'Resolved');
    send(res, {
      totalIncidents, openIncidents: value(status, 'Open'), resolvedIncidents,
      criticalIncidents: value(severity, 'Critical'), totalServices: services.reduce((sum, row) => sum + row.count, 0),
      healthyServices: value(services, 'Healthy'), degradedServices: value(services, 'Degraded'),
      downServices: value(services, 'Down'), severity, status, recentIncidents, recentDeployments, recentActivity,
    });
  });
  router.get('/activity', authenticate, async (req, res) => send(res, await listRecords(db.collection('activity_logs'), req.query, {
    searchFields: ['actorName', 'action', 'entityName'], projection: { seedKey: 0 },
    filters: { entityType: ['user', 'incident', 'service', 'deployment', 'resource'] },
  })));
  return router;
}

module.exports = { overviewRoutes };
