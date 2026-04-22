const express = require('express');
const path = require('path');
const { createDataRouter } = require('./server/routes/data');
function createServer() {
  const app = express();

  const dataRouter = createDataRouter({
    parseAllSessions: () => require('./parser').parseAllSessions(),
    refreshSessions: () => {
      delete require.cache[require.resolve('./parser')];
      return require('./parser').parseAllSessions();
    },
  });

  app.get('/api/data', dataRouter.getData);
  app.get('/api/refresh', dataRouter.refresh);

  // Serve static dashboard
  app.use(express.static(path.join(__dirname, 'public')));

  return app;
}

module.exports = { createServer };
