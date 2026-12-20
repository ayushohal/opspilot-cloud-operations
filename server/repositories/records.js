const { z } = require('zod');
const { validate, objectId, HttpError } = require('../utils/http');
const { pagination } = require('../validators/schemas');

async function findRecord(collection, id, options) {
  const record = await collection.findOne({ _id: objectId(id) }, options);
  if (!record) throw new HttpError(404, 'Record unavailable');
  return record;
}

async function listRecords(collection, query, { searchFields = [], filters = {}, date = 'createdAt', projection } = {}) {
  const schema = pagination.extend(Object.fromEntries(
    Object.entries(filters).map(([field, values]) => [field, z.enum(values).optional()])
  ));
  const { page, limit, search, ...match } = validate(schema, query);
  if (search && searchFields.length) {
    const expression = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    match.$or = searchFields.map(field => ({ [field]: expression }));
  }
  const [items, total] = await Promise.all([
    collection.find(match, { projection }).sort({ [date]: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(match),
  ]);
  return { items, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

module.exports = { findRecord, listRecords };
