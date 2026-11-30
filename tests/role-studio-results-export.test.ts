import test from 'node:test';
import assert from 'node:assert/strict';
import {
  studioResultsCsv, studioResultJson, progressStatus, type StudioDetail,
} from '../src/pages/admin/role-studio-results';

const example: StudioDetail = {
  invite: { id: 'abc', name: ' =SUM(2,3)', version: 3, status: 'reviewed', decision: 'Curation',
    createdAt: '', expiresAt: '', reviewedAt: '', submittedAt: '', openedAt: '2027-01-01' },
  responseRows: [{ label: 'Door handover', value: 'سأرجع لك\n"بعد قليل"' }],
  suggestions: [], notes: '\t=1', media: { video: 'https://private.test/signed-sensitive-token' },
  shift: {
    variant: 'door', engagement: { notesPlayed: 0, notesOpened: 2, notesAvailable: 3, transcriptsRead: 2,
      detailsCaught: 1, detailsObserved: 2, medianMomentMs: null, attentionFlags: [], followUp: 'Review work.' },
    teamRoute: { primary: 'curation', exploration: 'cx', avoided: ['social'], suggestions: [
      { team: 'curation', label: { en: 'Curation', ar: 'التنسيق' }, interestedTasks: 2,
        decisionEvidence: [{ moment: 'cur.work', consequence: 'The host checked in.' }], workSample: 'My work sample' },
    ] }, answers: [],
  },
};

test('CSV preserves Arabic, multiline text, team evidence and quotes while neutralizing formula cells', () => {
  const csv = studioResultsCsv([example]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes(`"' =SUM(2,3)"`));
  assert.ok(csv.includes(`"'\t=1"`));
  assert.ok(csv.includes('"Door handover — سأرجع لك\n""بعد قليل"""'));
  assert.ok(csv.includes('The host checked in.'));
  assert.ok(csv.includes('My work sample'));
  assert.ok(!csv.includes('signed-sensitive-token'));
  assert.ok(studioResultsCsv([{ ...example, notes:'\u200e＋3' }]).includes(`"'\u200e＋3"`));
});

test('individual exports contain saved responses, including legacy records, without temporary media access links', () => {
  const result = JSON.parse(studioResultJson(example));
  assert.equal(result.shift.teamRoute.primary, 'curation');
  assert.equal(result.organizer.decision,'Curation');
  assert.ok(!JSON.stringify(result).includes('signed-sensitive-token'));
  const legacy = { ...example, shift: undefined };
  assert.deepEqual(JSON.parse(studioResultJson(legacy)).responses, example.responseRows);
  assert.ok(!('shift' in JSON.parse(studioResultJson(legacy))));
});

test('only live invitations use the in-progress display status', () => {
  assert.equal(progressStatus({ ...example.invite, status:'invited' }), 'in-progress');
  assert.equal(progressStatus({ ...example.invite, status:'invited', openedAt: null }), 'invited');
  for (const status of ['reviewed', 'expired', 'revoked', 'submitted'] as const) {
    assert.equal(progressStatus({...example.invite, status}),status);
  }
});
