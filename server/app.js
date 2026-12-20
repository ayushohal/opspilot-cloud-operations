const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { HttpError, send, handleError } = require('./utils/http');
const { authenticate } = require('./middleware/auth');
const { authRoutes, userRoutes } = require('./routes/accounts');
const { recordRoutes } = require('./routes/records');
const { overviewRoutes } = require('./routes/dashboard');

function createApp({ db, client, config, logging = true }) {
  const app = express();
  const auth = authenticate(db, config);
  const dependencies = { db, client, config, authenticate: auth };
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin && origin !== config.clientOrigin) {
      throw new HttpError(403, 'Request origin is not allowed');
    }
    next();
  });
  if (logging) app.use(morgan(':method :status :response-time ms'));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', async (req, res) => {
    try {
      await db.command({ ping: 1 });
      send(res, { status: 'ready' });
    } catch {
      throw new HttpError(503, 'Database unavailable');
    }
  });
  app.use('/api/auth', authRoutes(dependencies));
  app.use('/api/users', auth, userRoutes(dependencies));
  for (const name of ['incidents', 'services', 'deployments', 'resources']) {
    app.use(`/api/${name}`, auth, recordRoutes(dependencies, name));
  }
  app.use('/api', overviewRoutes(db, auth));
  app.use((req, res, next) => next(new HttpError(404, 'Route unavailable')));
  app.use(handleError);
  return app;
}

module.exports = { createApp };
