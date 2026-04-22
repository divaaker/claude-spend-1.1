function sumQueryUsage(queries) {
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheCreationTokens = 0;
  let cacheReadTokens = 0;
  let cost = 0;

  for (const q of queries) {
    inputTokens += q.inputTokens || 0;
    outputTokens += q.outputTokens || 0;
    cacheCreationTokens += q.cacheCreationTokens || 0;
    cacheReadTokens += q.cacheReadTokens || 0;
    cost += q.cost || 0;
  }

  return {
    inputTokens,
    outputTokens,
    cacheCreationTokens,
    cacheReadTokens,
    totalTokens: inputTokens + cacheCreationTokens + cacheReadTokens + outputTokens,
    cost,
  };
}

function buildGrandTotals(sessions, dailyUsage, pricing) {
  const totalCacheCreationTokens = sessions.reduce((sum, s) => sum + s.cacheCreationTokens, 0);
  const totalCacheReadTokens = sessions.reduce((sum, s) => sum + s.cacheReadTokens, 0);
  const totalCost = sessions.reduce((sum, s) => sum + s.cost, 0);
  const totalAllInput = sessions.reduce(
    (sum, s) => sum + s.inputTokens + s.cacheCreationTokens + s.cacheReadTokens,
    0
  );

  const totalSaved = totalCacheReadTokens * (pricing.input - pricing.cacheRead);
  const cacheHitRate = totalAllInput > 0 ? totalCacheReadTokens / totalAllInput : 0;

  const grandTotals = {
    totalSessions: sessions.length,
    totalQueries: sessions.reduce((sum, s) => sum + s.queryCount, 0),
    totalTokens: sessions.reduce((sum, s) => sum + s.totalTokens, 0),
    totalInputTokens: sessions.reduce((sum, s) => sum + s.inputTokens, 0),
    totalOutputTokens: sessions.reduce((sum, s) => sum + s.outputTokens, 0),
    totalCacheCreationTokens,
    totalCacheReadTokens,
    totalCost,
    totalSaved,
    cacheHitRate,
    avgTokensPerQuery: 0,
    avgTokensPerSession: 0,
    dateRange: dailyUsage.length > 0
      ? { from: dailyUsage[0].date, to: dailyUsage[dailyUsage.length - 1].date }
      : null,
  };

  if (grandTotals.totalQueries > 0) {
    grandTotals.avgTokensPerQuery = Math.round(grandTotals.totalTokens / grandTotals.totalQueries);
  }
  if (grandTotals.totalSessions > 0) {
    grandTotals.avgTokensPerSession = Math.round(grandTotals.totalTokens / grandTotals.totalSessions);
  }

  return grandTotals;
}

module.exports = {
  sumQueryUsage,
  buildGrandTotals,
};
