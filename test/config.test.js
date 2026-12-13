import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the pasted subscription key', () => {
  assert.equal(normalizeConfig({ api_key: '  abc\n' }).api_key, 'abc');
});

test('normalizeConfig coerces the refresh interval from a form string', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
});

test('normalizeConfig falls back to the default on a nonsense interval', () => {
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
  assert.equal(normalizeConfig({ poll_frequency: -5 }).poll_frequency, 300);
});
