const { buildDataResponse } = require('../../contracts/api-schema');

function createDataRouter({ parseAllSessions, refreshSessions }) {
  let cachedData = null;

  function friendlyError(err) {
    const msg = err.message || String(err);
    if (err.code === 'ENOENT') {
      return {
        error: 'Claude Code data directory not found. Have you used Claude Code yet?',
        code: 'ENOENT',
      };
    }
    if (err.code === 'EPERM' || err.code === 'EACCES') {
      return {
        error: 'Permission denied reading Claude Code data. Try running with elevated permissions.',
        code: err.code,
      };
    }
    return { error: msg };
  }

  async function getFreshData(parseFn) {
    const parsed = await parseFn();
    cachedData = buildDataResponse(parsed);
    return cachedData;
  }

  return {
    async getData(req, res) {
      try {
        if (!cachedData) {
          await getFreshData(parseAllSessions);
        }
        res.json(cachedData);
      } catch (err) {
        res.status(500).json(friendlyError(err));
      }
    },

    async refresh(req, res) {
      try {
        const parseFn = typeof refreshSessions === 'function' ? refreshSessions : parseAllSessions;
        await getFreshData(parseFn);
        res.json({ ok: true, sessions: cachedData.sessions.length });
      } catch (err) {
        res.status(500).json(friendlyError(err));
      }
    },
  };
}

module.exports = { createDataRouter };
