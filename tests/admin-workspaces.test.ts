import test from 'node:test';
import assert from 'node:assert/strict';
import { adminWorkspaces, defaultAdminShortcuts, readAdminShortcuts } from '../src/utils/admin-workspaces';
import { canAccessAdminRoute } from '../src/utils/admin-permissions';

test('workspace directory follows page grants and consolidates partnerships only for workspace users', () => {
  const manager = adminWorkspaces('Super Admin');
  assert.ok(manager.some(item => item.path === '/admin/sponsorship'));
  assert.ok(!manager.some(item => item.path === '/admin/sponsor-outreach'));
  const comms = adminWorkspaces('Communications Lead');
  assert.ok(comms.some(item => item.path === '/admin/sponsor-outreach'));
  assert.ok(!comms.some(item => item.path === '/admin/sponsorship'));
  assert.deepEqual(adminWorkspaces('Content Manager', ['/admin/page-controls']).map(item => item.path), ['/admin/page-controls']);
  assert.deepEqual(adminWorkspaces('Check-in Scanner').map(item => item.path), ['/admin/scanner']);
  assert.deepEqual(adminWorkspaces(undefined), []);
});

test('the 2025 post-event statistics appear in the TEDxAmman 2025 group for Super Admin only', () => {
  const route = '/admin/partner-presentation';
  const presentation = adminWorkspaces('Super Admin').find(item => item.path === route);
  assert.equal(presentation?.label, '2025 Post Event Statistics & Data');
  assert.equal(presentation?.groupLabel, 'TEDxAmman 2025');

  for (const role of ['Sponsorship Team', 'Curation Team', 'Communications Lead', 'Read-only Viewer']) {
    assert.equal(canAccessAdminRoute(role, route, [route]), false);
    assert.ok(!adminWorkspaces(role).some(item => item.path === route));
  }
  assert.equal(canAccessAdminRoute(undefined, route), false);
});

test('saved shortcuts cannot restore revoked access, unknown routes, duplicates or oversized pin lists', () => {
  const manager = adminWorkspaces('Super Admin');
  const raw = JSON.stringify(['/admin/whatsapp', '/admin/whatsapp', '/admin/no-such-page', ...manager.map(item => item.path)]);
  const saved = readAdminShortcuts(raw, manager);
  assert.equal(saved.length, 6);
  assert.equal(new Set(saved).size, 6);
  assert.ok(!saved.includes('/admin/no-such-page'));
  assert.deepEqual(readAdminShortcuts(raw, adminWorkspaces('Content Manager', ['/admin/page-controls'])), ['/admin/page-controls']);
});

test('shortcut defaults remain small, authorized, and recover from malformed browser storage', () => {
  for (const role of ['Super Admin', 'Content Manager', 'Communications Lead', 'Read-only Viewer', 'Sponsorship Team']) {
    const available = adminWorkspaces(role);
    const defaults = defaultAdminShortcuts(available);
    assert.ok(defaults.length <= 4);
    assert.ok(defaults.every(path => available.some(item => item.path === path)));
    assert.deepEqual(readAdminShortcuts('{invalid', available), defaults);
    assert.deepEqual(readAdminShortcuts('{}', available), defaults);
    assert.deepEqual(readAdminShortcuts(null, available), defaults);
    assert.deepEqual(readAdminShortcuts('[]', available), []);
  }
});
