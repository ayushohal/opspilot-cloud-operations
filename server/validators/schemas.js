const { z } = require('zod');

const roles = ['admin', 'engineer', 'viewer'];
const severities = ['Low', 'Medium', 'High', 'Critical'];
const incidentStatuses = ['Open', 'Investigating', 'Monitoring', 'Resolved'];
const environments = ['Development', 'Staging', 'Production'];
const serviceStatuses = ['Healthy', 'Degraded', 'Down'];
const deploymentStatuses = ['Successful', 'Failed', 'In Progress'];
const resourceTypes = ['Virtual machine', 'Storage bucket', 'Database', 'Network'];
const resourceStatuses = ['Running', 'Stopped', 'Available'];
const text = (max = 120) => z.string().trim().min(1).max(max);
const optionalText = (max = 2000) => z.string().trim().max(max).default('');
const email = z.string().trim().max(254).email().transform(value => value.toLowerCase());
const validPassword = z.string().min(10).refine(value => Buffer.byteLength(value) <= 72, 'Use at most 72 UTF-8 bytes');
const register = z.strictObject({ name: text(), email, password: validPassword });
const login = z.strictObject({ email, password: z.string().min(1).refine(value => Buffer.byteLength(value) <= 72) });
const role = z.strictObject({ role: z.enum(roles) });
const reference = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid document ID').nullable();
const incident = z.strictObject({
  title: text(160), description: text(4000), severity: z.enum(severities),
  status: z.enum(incidentStatuses), assignedTo: reference.default(null),
  serviceId: reference.default(null), resolutionNotes: optionalText(4000),
});
const service = z.strictObject({
  name: text(), description: text(4000), environment: z.enum(environments),
  status: z.enum(serviceStatuses), owner: text(),
  endpoint: z.union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)]).default(''),
});
const deployment = z.strictObject({
  serviceId: reference.refine(Boolean, 'Select a service'), environment: z.enum(environments),
  version: text(80), status: z.enum(deploymentStatuses), description: optionalText(),
});
const resource = z.strictObject({
  name: text(), type: z.enum(resourceTypes), environment: z.enum(environments),
  region: text(80), status: z.enum(resourceStatuses),
  monthlyCost: z.number().min(0).max(1000000),
});
const patch = schema => z.strictObject(Object.fromEntries(
  Object.entries(schema.shape).map(([key, field]) => [
    key, ('removeDefault' in field ? field.removeDefault() : field).optional(),
  ])
)).refine(value => Object.keys(value).length > 0, 'Supply at least one field to update');
const pagination = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional(),
});

module.exports = {
  register, login, role, incident, service, deployment, resource, patch, pagination,
  severities, incidentStatuses, environments, serviceStatuses, deploymentStatuses, resourceTypes, resourceStatuses,
};
