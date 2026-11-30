import assert from 'node:assert/strict';
import test from 'node:test';
import type { HandlerEvent } from '@netlify/functions';
import jwt from 'jsonwebtoken';
import { handler } from '../netlify/functions/admin-audience-model';
import { SUPER_ADMIN_USERNAMES } from '../netlify/shared/admin-security';
import { audienceModel2025 } from '../netlify/shared/audience-model-2025';

test('the sample audience model has consistent breakdowns and is marked as a demonstration', () => {
  const { age, gender, primary, geography, international, total, universities, schools, schoolAgeAllocation, industries } = audienceModel2025;
  const counts = (rows: { count: number }[]) => rows.map(row => row.count);
  const sum = (rows: { count: number }[]) => counts(rows).reduce((left, right) => left + right, 0);
  for (const breakdown of [age, gender, primary, geography]) {
    assert.equal(sum(breakdown), total);
  }
  assert.equal(total, 240);
  assert.deepEqual(counts(primary), [80, 30, 38, 82, 10]);
  assert.deepEqual(counts(age), [14, 60, 62, 53, 51]);
  assert.deepEqual(counts(gender), [121, 119]);
  assert.deepEqual(counts(international), [41, 14, 9, 8, 6, 4, 2, 2]);
  assert.equal(sum(universities), primary[0].count);
  assert.equal(sum(schools), primary[1].count);
  assert.equal(sum(schoolAgeAllocation), primary[1].count);
  assert.equal(schoolAgeAllocation[0].count, age[0].count);
  assert.equal(sum(universities.slice(0, 3)), 66);
  assert.equal(sum(schools.slice(0, 3)), 19);
  assert.equal(sum(primary.slice(0, 3)), 148);
  assert.deepEqual(counts(industries), [38, 24, 15, 12, 11, 9, 6, 5, 10]);
  assert.equal(sum(industries), total - sum(universities) - sum(schools));
  assert.equal(industries[0].count, primary[2].count);
  assert.equal(industries[0].organizations.length, 4);
  assert.equal(industries[0].count - audienceModel2025.technologyRevision.previousCount, audienceModel2025.technologyRevision.reallocatedCount);
  assert.equal(industries[8].count, primary[4].count);
  assert.equal(sum(industries.slice(1, 8)), primary[3].count);
  for (const sector of industries) assert.equal(sum(sector.organizations), sector.count);
  assert.equal(
    sum(international),
    sum(geography.filter(row => row.id !== 'jordan')),
  );
  assert.equal(audienceModel2025.namedForeignCountries, 11);
  assert.equal(audienceModel2025.reportingBasis, 'demonstration');
  assert.deepEqual(audienceModel2025.vip.flatMap(group => counts(group.roles)), [6, 3, 12, 43, 2, 3, 5, 2]);
  assert.equal(audienceModel2025.notes.vip, '');
});

test('the audience model requires an active Super Admin session with 2FA and is never cached', async () => {
  const env = {
    SUPABASE_URL: 'https://synthetic.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service-key',
    JWT_SECRET: 'local-audience-model-test-secret',
  };
  const before = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const admin = {
    id: 'audience-test-admin',
    username: String(SUPER_ADMIN_USERNAMES[0]),
    role: 'Super Admin',
    status: 'active',
    session_version: 1,
    totp_enabled: true,
    page_access: ['/admin/partner-presentation'],
  };
  Object.assign(process.env, env);
  globalThis.fetch = async (input, init) => {
    assert.match(String(input), /^https:\/\/synthetic\.supabase\.co\/rest\/v1\/admin_users\?/);
    assert.equal(init?.method, 'GET');
    return new Response(JSON.stringify(admin), { headers: { 'Content-Type': 'application/json' } });
  };
  const token = () => jwt.sign({
    id: admin.id, username: admin.username, role: admin.role, sessionVersion: admin.session_version,
  }, env.JWT_SECRET, { issuer: 'TEDxAmman-admin', audience: 'TEDxAmman-admin-panel', expiresIn: '1m' });
  const call = (httpMethod: string, authorization?: string) =>
    handler({ httpMethod, headers: { authorization } } as HandlerEvent, {} as never, () => {});

  try {
    assert.equal((await call('OPTIONS'))?.statusCode, 204);
    assert.equal((await call('POST'))?.statusCode, 405);
    const anonymous = await call('GET');
    assert.equal(anonymous?.statusCode, 401);
    assert.equal(anonymous?.headers?.['Cache-Control'], 'no-store');
    assert.ok(!JSON.parse(anonymous.body!).model);

    const allowed = await call('GET', 'Bearer ' + token());
    assert.equal(allowed?.statusCode, 200);
    assert.equal(allowed?.headers?.['Cache-Control'], 'no-store');
    assert.deepEqual(JSON.parse(allowed.body!), { model: audienceModel2025 });

    admin.totp_enabled = false;
    const withoutTwoFactor = await call('GET', 'Bearer ' + token());
    assert.equal(withoutTwoFactor?.statusCode, 403);
    assert.ok(!JSON.parse(withoutTwoFactor.body!).model);

    admin.totp_enabled = true;
    admin.role = 'Read-only Viewer';
    admin.username = 'audience-test-viewer';
    const viewer = await call('GET', 'Bearer ' + token());
    assert.equal(viewer?.statusCode, 403);
    assert.ok(!JSON.parse(viewer.body!).model);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
