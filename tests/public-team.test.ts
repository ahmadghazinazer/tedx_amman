import test from 'node:test';
import assert from 'node:assert/strict';
import { publicTeamLinks, readPublicTeam, type TeamMember } from '../src/utils/public-team';

const old: TeamMember[] = [
  { id: 'marah', name: 'Marah Qatouni', role: 'Curation Member', tier: 4, level: 'member', department: 'Old department', image: '/local-marah.webp' },
  { id: 'retired', name: 'Retired Person', role: 'Member', tier: 4, image: '/retired.webp' }
];

test('live membership excludes absent and suspended profiles despite static portraits', () => {
  const result = readPublicTeam([
    { id: 'marah', name: 'Marah Qatouni', role: 'Curation Co-Lead', tier: 2, department: 'Curation' },
    { id: 'retired', name: 'Retired Person', status: 'suspended' }
  ], old);
  assert.deepEqual(result.map(p => p.id), ['marah']);
  assert.deepEqual(readPublicTeam([], old), []);
});

test('live co-lead and hierarchy changes take precedence over old display defaults', () => {
  const [marah] = readPublicTeam([{ id: 'marah', name: 'Marah Qatouni', role: 'Curation Co-Lead', tier: 2, department: 'Curation', image_url: 'https://example.org/new.webp' }], old);
  assert.equal(marah.role, 'Curation Co-Lead');
  assert.equal(marah.level, 'lead');
  assert.equal(marah.department, 'Curation');
  assert.equal(marah.image_url, 'https://example.org/new.webp');
  assert.equal(marah.image, '/local-marah.webp');
});

test('new leads retain their roles and compound names without a local profile', () => {
  const result = readPublicTeam([
    { id: 'ahmad', name: 'Ahmad Al Kayid', role: 'Curation Co-Lead', tier: 2, department: 'Curation' },
    { id: 'leen', name: 'Leen Esam Eddin', role: 'Operations & Logistics Member', tier: 3, tier_title: 'Member' }
  ], old);
  assert.equal(result[0].level, 'lead');
  assert.equal(result[0].role, 'Curation Co-Lead');
  assert.equal(result[1].name, 'Leen Esam Eddin');
  assert.equal(result[1].level, 'member');
});

test('executive leadership appears with the leads with its original title and tier', () => {
  const [manager] = readPublicTeam([{ name: 'Taya Jarra', role: 'Conference Manager', tier: 1 }], []);
  assert.equal(manager.level, 'lead');
  assert.equal(manager.role, 'Conference Manager');
  assert.equal(manager.tier, 1);
});

test('duplicate IDs and legacy name aliases do not create repeated cards', () => {
  const result = readPublicTeam([
    { id: 'qasem', name: 'Qasem Al Ramahi', role: 'Partnerships Sub-Lead', tier: 3 },
    { id: 'other', name: 'Qasem Ramahi', role: 'Member', tier: 4 },
    { id: 'qasem', name: 'Different Name', role: 'Member', tier: 4 }
  ], []);
  assert.equal(result.length, 1);
  assert.equal(result[0].level, 'sublead');
  assert.throws(() => readPublicTeam(null, old), /Invalid public team/);
});

test('public contacts are TED-only except Ahmad Al-Nazer and Tareq, regardless of hierarchy', () => {
  const links = [
    { icon: 'mail', href: 'mailto:private@example.org' },
    { icon: 'linkedin', href: 'https://www.linkedin.com/in/example/' },
    { icon: 'ted', href: 'https://www.ted.com/profiles/123456/about' },
    { icon: 'department', href: 'Curation' }
  ];
  const input = ['Yara Siddig', 'Ahmad Al Kayid', 'Different Founder', 'Ahmad Al-Nazer', 'Tareq Sarayji'].map((name, index) => ({ id: String(index), name, tier: 0, links }));
  const result = readPublicTeam(input, []);
  for (const member of result.slice(0, 3)) assert.deepEqual(member.links, [links[2]]);
  for (const member of result.slice(3)) assert.deepEqual(member.links, links.slice(0, 3));
  assert.equal(result[0].department, 'Curation', 'legacy hierarchy metadata is retained outside contact links');
  assert.deepEqual(input[0].links, links, 'sanitization does not edit private source records');
  const fallback = [{ id: 'fallback', name: 'Fallback Member', role: 'Member', links }];
  assert.deepEqual(readPublicTeam([{ id: 'fallback', name: 'Fallback Member' }], fallback)[0].links, [links[2]]);
});

test('a TED icon cannot disguise other contacts or unrelated URLs', () => {
  const links = ['mailto:private@example.org', 'https://ted.com.evil.example/profiles/123', 'https://www.ted.com@evil.example/profiles/123', 'https://www.ted.com/tedx/events/1', 'http://www.ted.com/profiles/123', 'https://www.ted.com:444/profiles/123'].map(href => ({ icon: 'ted', href }));
  assert.deepEqual(publicTeamLinks({ name: 'Yara Siddig', links }), []);
  assert.deepEqual(publicTeamLinks({ name: 'Yara Siddig', links: [{ icon: 'ted', href: 'https://www.ted.com/profiles/28919133?tracking=discarded#about' }] }), [{ icon: 'ted', href: 'https://www.ted.com/profiles/28919133' }]);
});
