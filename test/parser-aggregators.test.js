const test = require('node:test');
const assert = require('node:assert/strict');
const {
  sumQueryUsage,
  buildGrandTotals,
} = require('../src/core/parser/aggregators');

test('sumQueryUsage aggregates tokens and cost across queries', () => {
  const queries = [
    {
      inputTokens: 100,
      outputTokens: 20,
      cacheCreationTokens: 10,
      cacheReadTokens: 5,
      cost: 0.01,
    },
    {
      inputTokens: 200,
      outputTokens: 30,
      cacheCreationTokens: 0,
      cacheReadTokens: 15,
      cost: 0.02,
    },
  ];

  const totals = sumQueryUsage(queries);
  assert.deepEqual(totals, {
    inputTokens: 300,
    outputTokens: 50,
    cacheCreationTokens: 10,
    cacheReadTokens: 20,
    totalTokens: 380,
    cost: 0.03,
  });
});

test('buildGrandTotals computes rollups and date range', () => {
  const sessions = [
    {
      queryCount: 2,
      totalTokens: 1000,
      inputTokens: 500,
      outputTokens: 200,
      cacheCreationTokens: 100,
      cacheReadTokens: 200,
      cost: 0.1,
    },
    {
      queryCount: 3,
      totalTokens: 1500,
      inputTokens: 900,
      outputTokens: 300,
      cacheCreationTokens: 100,
      cacheReadTokens: 200,
      cost: 0.2,
    },
  ];
  const dailyUsage = [{ date: '2026-01-01' }, { date: '2026-01-02' }];
  const pricing = { input: 3 / 1e6, cacheRead: 0.3 / 1e6 };

  const totals = buildGrandTotals(sessions, dailyUsage, pricing);

  assert.equal(totals.totalSessions, 2);
  assert.equal(totals.totalQueries, 5);
  assert.equal(totals.totalTokens, 2500);
  assert.equal(totals.totalCacheReadTokens, 400);
  assert.deepEqual(totals.dateRange, { from: '2026-01-01', to: '2026-01-02' });
  assert.equal(totals.avgTokensPerQuery, 500);
  assert.equal(totals.avgTokensPerSession, 1250);
  assert.equal(totals.totalSaved, 400 * ((3 / 1e6) - (0.3 / 1e6)));
});
