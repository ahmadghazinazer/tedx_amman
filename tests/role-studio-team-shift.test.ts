import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  actPilot,
  newTeamShift,
  pilotView,
  pilotReview,
  type PilotState,
  type PilotMedia,
} from '../netlify/shared/role-studio-shift-pilot';
import { v2Modules } from '../netlify/shared/role-studio-v2-bank';
import type { ShiftAct } from '../src/lib/role-studio-shift';

const desks = ['curation', 'partnerships', 'swat', 'social', 'cx'] as const;
type Team = (typeof desks)[number];
const photo = randomUUID(),
  video = randomUUID();
function media(team: Team) {
  return new Map<string, PilotMedia>([
    [photo, { kind: 'photo', src: 'fixture' }],
    [video, { kind: 'video', src: 'fixture', team }],
  ]);
}
function start(variant = 0) {
  return newTeamShift('teams-demo-' + variant, 'Role Studio tester', variant, '2040-01-01T00:00:00Z');
}
function answer(state: PilotState, primary: Team, exploration: Team): ShiftAct {
  const { moment, revision } = pilotView(state);
  const act = (move: string, value?: unknown) => ({ moment: moment.id, revision, move, value });
  switch (moment.id) {
    case 'desk.consent':
      return act('agree', { accepted: true, locale: state.variant % 2 ? 'ar' : 'en' });
    case 'desk.hours':
      return act('send', { hours: 6, weekdayEvenings: true, weekends: false, eventWeek: true });
    case 'desk.languages':
      return act('send', ['en', 'ar']);
    case 'desk.returning':
      return act('new');
    case 'desk.skills':
      return act('send', ['writing']);
    case 'desk.help':
      return act('send', 'Editing invitations.');
    case 'jobs.claim': {
      const ids = moment.tasks!.map((t) => t.id);
      return act('claim', { love: ids.slice(0, 5), avoid: ids.slice(5, 7) });
    }
    case 'core.handover':
      return act('text', 'Please leave the folders at the model exhibit.');
    case 'teams.route':
      return act('choose', {
        primary,
        exploration,
        avoided: desks.filter((d) => d !== primary && d !== exploration),
      });
    case 'camera.pass':
      return act('save', { photo, video, cameraConsent: true });
    case 'lights.debrief': {
      const ids = moment.teams!.map((t) => t.id);
      assert.deepEqual(new Set(ids), new Set([primary, exploration]));
      return act('rank', { ranked: ids, learn: exploration, lead: false });
    }
    case 'lights.replay':
      return act('finish');
  }
  if (moment.kind === 'triage') return act('handle');
  if (moment.kind === 'board')
    return act(
      'assign',
      moment.board!.cards.slice(0, 2).map((c) => c.id),
    );
  if (moment.kind === 'work') return act(moment.options[0].id, 'My sample for ' + moment.id);
  if (moment.options.length) return act(moment.options[0].id);
  throw Error('Unhandled moment ' + moment.id);
}
function reach(id: string, primary: Team = 'social', exploration: Team = 'cx', variant = 0) {
  let state = start(variant);
  while (pilotView(state).moment.id !== id)
    state = actPilot(state, answer(state, primary, exploration), media(primary));
  return state;
}

test('all twenty desk pairs resume, use the chosen video prompt, and produce private bilingual results', () => {
  for (const [i, primary] of desks.entries()) {
    for (const [j, exploration] of desks.entries()) {
      if (primary === exploration) continue;
      let state = start((i + j) % 3);
      const length = pilotView(state).total;
      while (pilotView(state).moment.kind !== 'card') {
        const view = pilotView(state),
          m = view.moment;
        assert.equal(view.version, 3);
        assert.equal(view.experience, 'team-shift');
        assert.equal(view.total, length);
        assert.doesNotMatch(
          JSON.stringify(view),
          /\{\w+\}|triageKeys|detailCaught|bankVersion|detailChoices|"evidence"|"accepts"/,
        );
        assert.ok(m.message.en && m.message.ar && m.title.en && m.title.ar);
        if (m.kind === 'route') assert.deepEqual(new Set(m.desks!.map((d) => d.id)), new Set(desks));
        if (m.kind === 'media') {
          assert.equal(view.promptTeam, primary);
          assert.deepEqual(m.message, v2Modules[primary].camera);
        }
        const action = answer(state, primary, exploration);
        const next = actPilot(state, action, media(primary));
        assert.equal(actPilot(next, action, media(primary)), next);
        state = JSON.parse(JSON.stringify(next));
      }
      const card = pilotView(state);
      assert.equal(card.index + 1, length);
      assert.equal(card.status, 'submitted');
      assert.ok(card.replay.some((e) => e.moment === primary + '.work'));
      assert.ok(card.replay.some((e) => e.moment === exploration + '.work'));
      assert.equal(card.cardMoments.length, 3);
      const review = pilotReview([state])[0];
      assert.equal(review.status, 'submitted');
      assert.deepEqual(
        review.teamRoute!.suggestions.map((s) => s.team),
        [primary, exploration],
      );
      assert.deepEqual(
        review.teamRoute!.suggestions.map((s) => s.workSample),
        [primary, exploration].map((id) => 'My sample for ' + id + '.work'),
      );
      assert.equal(review.answers.length, length - 1);
      for (const a of review.answers) {
        assert.ok(a.title && a.response, a.moment);
        assert.doesNotMatch(a.response, /\{\w+\}/, a.moment);
      }
      assert.equal(JSON.stringify(review).includes(photo), false);
      assert.equal(JSON.stringify(review).includes(video), false);
    }
  }
});

test('the server checks both selected desks, avoid constraints, card assignments and the video team', () => {
  const route = reach('teams.route'),
    a = answer(route, 'social', 'cx');
  for (const bad of [
    { primary: 'cx', exploration: 'cx', avoided: [] },
    { primary: 'bogus', exploration: 'social', avoided: [] },
    { primary: 'curation', exploration: 'social', avoided: ['social'] },
    { primary: 'curation', exploration: 'social', avoided: ['swat', 'swat'] },
  ])
    assert.throws(() => actPilot(route, { ...a, value: bad }));
  const atBoard = reach('social.board');
  assert.throws(() => actPilot(atBoard, { ...answer(atBoard, 'social', 'cx'), value: ['name', 'name'] }));
  const atMedia = reach('camera.pass');
  assert.throws(
    () => actPilot(atMedia, answer(atMedia, 'social', 'cx'), media('cx')),
    /photo and team video/,
  );
  const rank = reach('lights.debrief');
  assert.throws(() =>
    actPilot(rank, {
      ...answer(rank, 'social', 'cx'),
      value: { ranked: ['cx', 'social'], learn: 'swat', lead: false },
    }),
  );
});

test('changed desk facts change the consequence even when the person makes the same move', () => {
  const respond = (variant: number, elapsedMs: number) => {
    const state = reach('social.board', 'social', 'cx', variant);
    const a = {
      ...answer(state, 'social', 'cx'),
      value: ['A', 'C'],
      elapsedMs,
      activeClockMs: elapsedMs,
    };
    return actPilot(state, a).log.at(-1)!;
  };
  assert.equal(respond(0, 0).detailCaught, true);
  assert.equal(respond(1, 0).detailCaught, false);
  assert.notEqual(respond(0, 0).event.text.ar, respond(1, 0).event.text.ar);
  assert.deepEqual(respond(1, 0).evidence, respond(1, 45000).evidence);
  const state = reach('social.interrupt');
  const a = answer(state, 'social', 'cx');
  assert.notDeepEqual(
    actPilot(state, { ...a, move: 'c' }).log.at(-1)!.event.text,
    actPilot(state, { ...a, move: 'b' }).log.at(-1)!.event.text,
  );
});
