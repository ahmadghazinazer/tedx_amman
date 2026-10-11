import { test } from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Migration helper is JavaScript without declaration files.
import { resolveEnvironment, requireEnvironment } from '../scripts/cloudflare/environment-values.mjs';

test('masked production exports cannot become Cloudflare bindings', () => {
  const result = resolveEnvironment({ SMTP_CONFIG_ENCRYPTION_KEY: '****************abcd', JWT_SECRET: 'original-jwt-value' });
  assert.deepEqual(result.resolved, { JWT_SECRET: 'original-jwt-value' });
  assert.deepEqual(result.unresolved, ['SMTP_CONFIG_ENCRYPTION_KEY']);
  assert.throws(() => requireEnvironment(result.resolved, ['SMTP_CONFIG_ENCRYPTION_KEY']), /real original value/);
  assert.throws(() => requireEnvironment({ KEY: '****************abcd' }, ['KEY']), /real original value/);
});

test('stale local keys and masks cannot replace masked production keys', () => {
  const source = { EMAIL_JOB_ENCRYPTION_KEY: '****************abcd' };
  assert.throws(() => resolveEnvironment(source, { EMAIL_JOB_ENCRYPTION_KEY: 'stale-key-efgh' }), /production suffix/);
  assert.throws(() => resolveEnvironment(source, { EMAIL_JOB_ENCRYPTION_KEY: source.EMAIL_JOB_ENCRYPTION_KEY }), /unavailable/);
  assert.throws(() => resolveEnvironment({ JWT_SECRET: 'current-key' }, { JWT_SECRET: 'old-key' }), /not an exported masked key/);
  const result = resolveEnvironment(source, { EMAIL_JOB_ENCRYPTION_KEY: 'original-long-key-abcd' });
  assert.deepEqual(result.recovered, ['EMAIL_JOB_ENCRYPTION_KEY']);
  assert.deepEqual(result.unresolved, []);
});
