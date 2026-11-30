import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

test('both public team routes redact non-TED contacts while the authenticated registry preserves them and legacy hierarchy', async () => {
  process.env.SUPABASE_URL = 'https://team-contacts-fixture.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-service-key';
  process.env.JWT_SECRET = 'synthetic-team-contacts-session-secret';
  const adminId = '61000000-0000-4000-8000-000000000001';
  const session = jwt.sign({ id: adminId, username: 'ahmadnazertedxamman', role: 'Super Admin', sessionVersion: 1 }, process.env.JWT_SECRET, { algorithm: 'HS256', issuer: 'TEDxAmman-admin', audience: 'TEDxAmman-admin-panel' });
  const contactLinks = [{ icon: 'mail', href: 'mailto:fixture@example.org' }, { icon: 'ted', href: 'https://www.ted.com/profiles/28919133' }, { icon: 'department', href: 'Partnerships' }];
  const rows = [{ id: 'yara', name: 'Yara Siddig', tier: 0, links: contactLinks }, { id: 'ahmad', name: 'Ahmad Al-Nazer', tier: 0, links: contactLinks }];
  const original = globalThis.fetch;
  let legacy = false;
  let adminReads = 0;
  globalThis.fetch = async input => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    if (url.pathname.endsWith('/admin_users')) {
      adminReads++;
      return Response.json([{ id: adminId, username: 'ahmadnazertedxamman', role: 'Super Admin', status: 'active', session_version: 1, totp_enabled: true, page_access: null }]);
    }
    assert.ok(url.pathname.endsWith('/team_members'), 'unexpected external request blocked');
    if (url.searchParams.get('select') !== '*') {
      assert.equal(url.searchParams.get('status'), 'eq.active');
      if (legacy && url.searchParams.get('select')?.includes('department')) return Response.json({ code: '42703', message: 'Synthetic legacy hierarchy missing' }, { status: 400 });
    }
    return Response.json(rows);
  };
  try {
    const { handler } = await import('../netlify/functions/admin-team');
    const { handler: publicHandler } = await import('../netlify/functions/public-team');
    const event = (authorization?: string) => ({ httpMethod: 'GET', headers: authorization ? { authorization } : {}, queryStringParameters: {}, body: null, isBase64Encoded: false }) as never;
    const call = async (route: typeof handler, authorization?: string) => {
      const reply = await route(event(authorization), {} as never, () => {}) as { statusCode: number; body: string };
      assert.equal(reply.statusCode, 200);
      return JSON.parse(reply.body);
    };
    const anonymous = await call(handler);
    assert.equal(anonymous.isAdmin, false);
    assert.deepEqual(anonymous.team[0].links, [contactLinks[1]]);
    assert.equal(anonymous.team[0].department, 'Partnerships');
    assert.deepEqual(anonymous.team[1].links, contactLinks.slice(0, 2));
    const privateRegistry = await call(handler, 'Bearer ' + session);
    assert.equal(privateRegistry.isAdmin, true);
    assert.deepEqual(privateRegistry.team[0].links, contactLinks);
    const readsBefore = adminReads;
    const publicWithSession = await call(publicHandler, 'Bearer ' + session);
    assert.equal(adminReads, readsBefore, 'the public route ignores an attached admin session');
    assert.equal(publicWithSession.isAdmin, false);
    assert.deepEqual(publicWithSession.team[0].links, [contactLinks[1]]);
    legacy = true;
    const legacyResponse = await call(handler);
    assert.equal(legacyResponse.team[0].department, 'Partnerships');
    assert.deepEqual(legacyResponse.team[0].links, [contactLinks[1]]);
    assert.deepEqual(rows[0].links, contactLinks, 'private stored values are not mutated by public reads');
  } finally { globalThis.fetch = original; }
});
