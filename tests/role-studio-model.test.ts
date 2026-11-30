import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeStudioAnswers, parseStudioAnswers, scoreStudioAnswers,
  STUDIO_ROLES, STUDIO_STATIONS, STUDIO_TASKS,
  type StudioAnswers,
} from '../src/lib/role-studio';

const sample: StudioAnswers = {
  version: 1, station: 'arrival', tasks: ['route', 'talk'], decision: 'walk', pivot: 'relay',
  reason: 'People already have the old information.', handoff: 'اسأل فريق الاستقبال عن الخريطة المحدثة.',
  preferredRole: 'attendees', learnRole: 'curation', accessNote: '',
};

test('all scenarios, actions and changes produce readable reviewer evidence', () => {
  for (const station of STUDIO_STATIONS) for (const action of station.actions) for (const change of station.updates) {
    const answer = parseStudioAnswers({...sample, station:station.id, decision:action.id, pivot:change.id});
    assert.ok(answer);
    const rows = describeStudioAnswers(answer);
    for (const value of [action.label,change.label,change.feedback,sample.reason,sample.handoff]) {
      assert.ok(rows.some(row => row.value === value));
    }
    const role = scoreStudioAnswers(answer).find(match => match.role === action.role);
    assert.ok(role);
    assert.ok(role.evidence.some(text => text.includes(action.label)));
  }
});

test('rejects mixed branches, invalid options, duplicate tasks, malformed text and unsupported versions', () => {
  const invalid = [
    {version:2},{station:'unknown'},{decision:'speaker'},{pivot:'freeze'},{tasks:['route','route']},
    {tasks:['route','private-key']},{tasks:['route']},{tasks:['route','talk','demo']},
    {tasks:'route,talk'},{preferredRole:'other'},{learnRole:[]},{handoff:'   '},
    {handoff:'x'.repeat(1201)},{reason:' '},{reason:'x'.repeat(501)},{accessNote:'x'.repeat(501)},
  ];
  for (const patch of invalid) assert.equal(parseStudioAnswers({...sample,...patch}),null);
  for (const value of [null,[],1,'bad',{}]) assert.equal(parseStudioAnswers(value),null);
});

test('matches come only from chosen actions and support tasks; equal signals share the same score', () => {
  const expected = scoreStudioAnswers(sample);
  const action = STUDIO_STATIONS.find(station => station.id === sample.station)!.actions.find(choice => choice.id === sample.decision)!;
  assert.ok(expected.some(match => match.role === action.role && match.score >= 2));
  const unscored = parseStudioAnswers({...sample, handoff:'Different language or delivery',reason:'Another reason',
    preferredRole:'partners',learnRole:'international',accessNote:'A written introduction', photo:'portrait',video:'recording'});
  assert.ok(unscored);
  assert.equal('photo' in unscored,false);
  assert.deepEqual(scoreStudioAnswers(unscored),expected);
  assert.deepEqual(scoreStudioAnswers({...sample,tasks:[...sample.tasks].reverse()}),expected);
  const twoIndependentTasks = STUDIO_TASKS.filter(task => task.role !== action.role).slice(0,2);
  const matches = scoreStudioAnswers({...sample,tasks:twoIndependentTasks.map(task => task.id)});
  assert.equal(matches[1].score,matches[2].score);
  assert.deepEqual(new Set(STUDIO_TASKS.map(task => task.role)),new Set(STUDIO_ROLES.map(role => role.id)));
});

test('accepts short handovers and text-only submissions without an introduction', () => {
  const valid = parseStudioAnswers({...sample,reason:' س ',handoff:' م ', accessNote:'   '});
  assert.ok(valid);
  assert.equal(valid.reason,'س');
  assert.equal(valid.handoff,'م');
  assert.equal(valid.accessNote,'');
});
