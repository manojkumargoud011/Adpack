const express = require('express');
const cors = require('cors');
const { createApiRouter } = require('./routes/apiRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp(store, dbInfo = { mode: 'json' }) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/', (req, res) => {
    res.json({
      name: 'FairSlot — The Intelligent Marketplace Visibility Allocator API',
      status: 'running',
      databaseMode: dbInfo.mode,
      healthEndpoint: '/api/health',
    });
  });

  app.use('/api', createApiRouter(store, dbInfo));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
