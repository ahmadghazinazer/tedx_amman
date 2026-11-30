import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { newTeamShift, pilotView } from '../netlify/shared/role-studio-shift-pilot';
import { withStudioVoice } from '../netlify/shared/role-studio-voice-delivery';

test('a demo invitation works using its bilingual transcript without contacting private voice storage', async () => {
  const expires = new Date(Date.now() + 120_000).toISOString();
  const view = pilotView(newTeamShift('test', 'Demo organizer', 0, expires));
  const db = { get storage() { throw Error('Public demo requested private storage'); } } as unknown as SupabaseClient;
  assert.ok(view.moment.transcript?.en);
  assert.ok(view.moment.transcript?.ar);
  assert.equal(await withStudioVoice(db, view, expires), view);
});
