import assert from 'node:assert/strict';
import test from 'node:test';
import { curator, director, restricted, intakeDatabase, migration } from './helpers/event-intake-database';
import { validatedApplication } from '../netlify/shared/event-applications';

test('all application types return a durable reference, enforce intake gates and preserve retry semantics', async () => {
  const db = await intakeDatabase();
  const submit = (id: string, kind: string, answers: object) =>
    db.query<{ reference: string }>('SELECT submit_event_application($1,$2,$3) AS reference', [
      id,
      kind,
      JSON.stringify(answers),
    ]);
  try {
    await db.exec('SET ROLE service_role');
    const talk = validatedApplication({
      kind: 'talk',
      requestId: crypto.randomUUID(),
      answers: {
        email: 'GUEST@example.org',
        mobile: '+962 790000000',
        full_name: 'Guest Speaker ',
        talk_title: 'A local idea',
        talk_description: 'A useful idea for Amman',
        talk_language: 'English',
        talk_topic: 'Society',
        'talk_tags[]': ['Education', 'Art', 'Education'],
        approval: 'on',
      },
    });
    assert.deepEqual(talk.answers.tags, ['Art', 'Education']);
    assert.equal(talk.answers.email, 'guest@example.org');
    const first = (await submit(talk.requestId, talk.kind, talk.answers)).rows[0].reference;
    assert.match(first, /^[\da-f-]{36}$/);
    assert.equal((await submit(talk.requestId, talk.kind, talk.answers)).rows[0].reference, first);
    await assert.rejects(submit(talk.requestId, talk.kind, { ...talk.answers, title: 'Changed' }), {
      code: 'PT409',
    });
    const team = validatedApplication({
      kind: 'team',
      requestId: crypto.randomUUID(),
      answers: {
        firstName: 'Local',
        lastName: 'Volunteer',
        email: 'local@example.org',
        motivation: 'Coordinate arrivals.',
        role: 'Operations & Logistics',
      },
    });
    const { reference } = (await submit(team.requestId, team.kind, team.answers)).rows[0];
    await db.exec("UPDATE site_settings SET status_volunteer_applications='CLOSED'");
    assert.equal((await submit(team.requestId, team.kind, team.answers)).rows[0].reference, reference);
    await assert.rejects(submit(crypto.randomUUID(), 'team', team.answers), { code: 'PT409' });
    const workshop = validatedApplication({
      kind: 'workshop',
      requestId: crypto.randomUUID(),
      answers: {
        fullName: 'Regional Organizer',
        email: 'organizer@example.org',
        phone: '0790000000',
        tedxEvent: 'TEDxLocal',
        role: 'Licensee',
        year: '2025',
      },
    });
    await submit(workshop.requestId, workshop.kind, workshop.answers);
    await db.query("SELECT update_event_workshop($1,0,false,'2027-03-01')", [director]);
    await assert.rejects(submit(crypto.randomUUID(), 'workshop', workshop.answers), { code: 'PT409' });
    await assert.rejects(db.query('SELECT update_event_workshop($1,0,true,NULL)', [director]), { code: 'PT409' });
    await assert.rejects(db.query('SELECT update_event_workshop($1,1,true,NULL)', [curator]), { code: '42501' });
    await db.exec("UPDATE page_controls SET state='paused' WHERE path='/publishtalk'");
    await assert.rejects(submit(crypto.randomUUID(), 'talk', talk.answers), { code: 'PT409' });
    await db.exec("UPDATE page_controls SET state='live'; UPDATE site_settings SET coming_soon_mode=true");
    await assert.rejects(submit(crypto.randomUUID(), 'talk', talk.answers), { code: 'PT409' });
    assert.equal((await db.query('SELECT id FROM event_applications')).rows.length, 3);
    await db.exec('RESET ROLE');
    await db.exec(migration);
    assert.equal((await db.query('SELECT revision, accepting FROM event_workshop')).rows[0].accepting, false);
    for (const role of ['anon', 'authenticated']) {
      await db.exec('SET ROLE ' + role);
      for (const table of ['event_applications', 'event_programmes', 'event_workshop']) {
        await assert.rejects(db.query('SELECT * FROM ' + table), { code: '42501' });
      }
      await assert.rejects(submit(crypto.randomUUID(), 'talk', talk.answers), { code: '42501' });
      await db.exec('RESET ROLE');
    }
  } finally {
    await db.close();
  }
});

test('programme saves are private until a role-authorized publication, can be withdrawn, and never edit the archive', async () => {
  const db = await intakeDatabase();
  const item = {
    id: crypto.randomUUID(),
    title: 'A new idea',
    time_range: '11:00–11:20',
    duration: '',
    description: '',
  };
  async function change(actor: string, revision: number, action: string, draft: unknown = null) {
    const result = await db.query<{
      result: {
        draft: (typeof item)[];
        published: (typeof item)[];
        published_at: string | null;
        revision: number;
      };
    }>('SELECT edit_event_programme($1,2027,$2,$3,$4) AS result', [
      actor,
      revision,
      action,
      JSON.stringify(draft),
    ]);
    return result.rows[0].result;
  }
  try {
    await db.exec('SET ROLE service_role');
    await assert.rejects(change(restricted, 0, 'save', [item]), { code: '42501' });
    await assert.rejects(change(curator, 0, 'publish'), { code: '22023' });
    const saved = await change(curator, 0, 'save', [item]);
    assert.deepEqual(saved.published, []);
    assert.deepEqual(saved.draft, [item]);
    await assert.rejects(change(director, 0, 'publish'), { code: 'PT409' });
    const live = await change(director, 1, 'publish');
    assert.deepEqual(live.published, [item]);
    assert.ok(live.published_at);
    const edit = await change(curator, 2, 'save', [{ ...item, title: 'A private correction' }]);
    assert.deepEqual(edit.published, [item]);
    const withdrawn = await change(curator, 3, 'unpublish');
    assert.deepEqual(withdrawn.published, []);
    assert.equal(withdrawn.published_at, null);
    assert.equal(withdrawn.draft[0].title, 'A private correction');
    await db.exec("UPDATE admin_users SET status='suspended' WHERE role='Curation Team'");
    await assert.rejects(change(curator, 4, 'publish'), { code: '42501' });
    await db.exec('RESET ROLE');
    assert.deepEqual((await db.query('SELECT title FROM event_schedule')).rows, [{ title: 'Archived 2025 talk' }]);
    assert.equal((await db.query('SELECT action FROM audit_logs')).rows.length, 4);
  } finally {
    await db.close();
  }
});
