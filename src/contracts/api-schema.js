function withDefault(value, fallback) {
  return value == null ? fallback : value;
}

function normalizeArray(value) {
  return Array.isArray(value) ? value : [];
}

function normalizeObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function buildDataResponse(parsedData) {
  const data = normalizeObject(parsedData);

  return {
    meta: {
      apiVersion: '1',
      generatedAt: new Date().toISOString(),
    },
    totals: normalizeObject(data.totals),
    sessions: normalizeArray(data.sessions),
    dailyUsage: normalizeArray(data.dailyUsage),
    modelBreakdown: normalizeArray(data.modelBreakdown),
    projectBreakdown: normalizeArray(data.projectBreakdown),
    topPrompts: normalizeArray(data.topPrompts),
    insights: normalizeArray(data.insights),
    warnings: normalizeArray(data.warnings),
  };
}

module.exports = { buildDataResponse };
