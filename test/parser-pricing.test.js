const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MODEL_PRICING,
  getPricing,
  calculateQueryTotals,
} = require('../src/core/parser/pricing');

test('getPricing resolves Opus 4.6 aliases', () => {
  assert.equal(getPricing('claude-opus-4-6'), MODEL_PRICING['opus-4.6']);
  assert.equal(getPricing('claude-opus-4.6'), MODEL_PRICING['opus-4.6']);
});

test('getPricing falls back to sonnet defaults for unknown model', () => {
  assert.equal(getPricing('some-unknown-model'), MODEL_PRICING.sonnet);
});

test('calculateQueryTotals computes token totals and cost', () => {
  const usage = {
    input_tokens: 1000,
    cache_creation_input_tokens: 200,
    cache_read_input_tokens: 300,
    output_tokens: 400,
  };
  const pricing = MODEL_PRICING.sonnet;
  const result = calculateQueryTotals(usage, pricing);

  assert.equal(result.totalTokens, 1900);
  assert.equal(result.inputTokens, 1000);
  assert.equal(result.outputTokens, 400);
  assert.equal(result.cacheCreationTokens, 200);
  assert.equal(result.cacheReadTokens, 300);

  const expectedCost = (1000 * pricing.input)
    + (200 * pricing.cacheWrite)
    + (300 * pricing.cacheRead)
    + (400 * pricing.output);
  assert.equal(result.cost, expectedCost);
});
