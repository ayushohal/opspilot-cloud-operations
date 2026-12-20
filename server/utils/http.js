const { ObjectId } = require('mongodb');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function objectId(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new HttpError(400, 'Invalid document ID');
  }
  return new ObjectId(value);
}

function validate(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new HttpError(400, 'Check the submitted fields', result.error.issues.map(issue => ({
      field: issue.path.join('.'), message: issue.message,
    })));
  }
  return result.data;
}

const send = (res, data, status = 200) => res.status(status).json({ data });

function handleError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: { message: error.message, details: error.details } });
  }
  if (error.code === 11000) return res.status(409).json({ error: { message: 'A record with these values already exists' } });
  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    return res.status(error.status).json({ error: { message: 'Invalid or oversized JSON body' } });
  }
  console.error('Request failed:', error.name || 'Error', Number.isInteger(error.code) ? error.code : '');
  return res.status(500).json({ error: { message: 'An unexpected error occurred' } });
}

module.exports = { HttpError, objectId, validate, send, handleError };
