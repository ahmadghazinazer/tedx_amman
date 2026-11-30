import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import {
  candidateBank, teamTasks, v2Checksum, v2Core, v2Modules, v2Teams, v2Version,
} from '../netlify/shared/role-studio-v2-bank';

test('five recruiting teams offer eighteen tasks; optional teams replace only their fallback', () => {
  const active = v2Teams.filter(t => t.active);
  assert.deepEqual(active.map(t => t.id), ['curation','partnerships','swat','social','cx']);
  assert.ok(active.every(t => t.min <= t.max));
  assert.equal(teamTasks().length, 18);
  assert.deepEqual(teamTasks().filter(t => t.fallbackFor).map(t => t.id), ['setup','inbox','run-sheet']);
  const additional = teamTasks([...active.map(t => t.id), 'tech']);
  assert.equal(additional.length, 18);
  assert.ok(additional.some(t => t.id === 'scanners'));
  assert.ok(additional.some(t => t.id === 'run-sheet'));
  assert.ok(!additional.some(t => t.id === 'inbox'));
  const optional = ['tech','international','strategy'];
  for (let mask = 0; mask < 8; mask++) {
    const ids = [...active.map(t => t.id), ...optional.filter((_, index) => mask & (1 << index))];
    const offered = teamTasks(ids);
    assert.equal(offered.length, 18);
    assert.deepEqual(new Set(offered.map(task => task.team)), new Set(ids));
    assert.equal(offered.some(task => task.id === 'milestones'), ids.includes('strategy'));
  }
});

test('all eight bilingual modules have two decisions and an assessable work sample', () => {
  for (const t of v2Teams) {
    const m = v2Modules[t.id];
    assert.equal(m.questions.length,2);
    assert.match(m.camera.ar, /[\u0600-\u06ff]/u);
    for (const q of m.questions) {
      assert.equal(q.options.length,4);
      for (const option of q.options) {
        assert.ok(Object.keys(option.values).length > 0);
        assert.match(option.text.ar, /[\u0600-\u06ff]/u);
      }
    }
    assert.ok(m.work.criteria.length || (m.work.variants.length && m.work.variants.every(v => v.criteria.length)));
    assert.equal(t.starter_tasks.length,t.subroles.length);
  }
  assert.deepEqual(v2Core.issues.map(i => i.id),['A','B','C','D']);
  assert.equal(v2Core.sort_key.length, 12);
  assert.ok(v2Core.sort_key.every(item => Object.keys(item.values).length > 0));

});

test('candidate responses contain only released questions and stable, personalized choice orders', () => {
  const seed = 'disposable-invitation';
  const first = candidateBank(seed, ['social', 'swat', 'tech', 'invalid', 'swat']);
  assert.equal(first.version, v2Version);
  assert.equal(v2Checksum.length,64);
  assert.equal(candidateBank(seed).modules.length,0);
  assert.deepEqual(first.modules.map(m => m.teamId), ['social','swat']);
  assert.deepEqual(first, candidateBank(seed, ['social','swat']));
  assert.notDeepEqual(first.tasks, candidateBank(seed + '-2').tasks);
  const orders = new Set(Array.from({length:12}, (_,i) =>
    candidateBank('shift-' + i).core.followup.options.map(o => o.id).join('')));
  assert.ok(orders.size > 1);
  const dto = JSON.stringify(first);
  for (const key of ['dimension_weights','skill_tags','values','criteria','sort_key','missing_owner','starter_tasks','approval','confidence','allocation','requires-medical-review']) {
    assert.ok(!dto.includes('"' + key + '"'), 'Candidate data exposed ' + key);
  }
  assert.deepEqual(first.tasks.map(t => t.id).sort(), teamTasks().map(t => t.id).sort());
});

test('the browser bundles contain no V2 answer keys, team weights or private bank imports', async () => {
  const output = await build({
    entryPoints: ['src/pages/RoleStudio.tsx','src/pages/admin/RoleStudioReview.tsx'],
    outdir: 'role-studio-bundle-test', platform:'browser', format:'esm', bundle:true,
    packages:'external', external:['*.css'], write:false, splitting:true, metafile:true,
    loader:{'.css':'empty','.m4a':'file','.mp4':'file','.webp':'file','.jpg':'file','.png':'file'}, logLevel:'silent',
  });
  for (const input of Object.keys(output.metafile.inputs)) {
    assert.doesNotMatch(input.replaceAll('\\','/'), /content\/role-studio\/v2\/|netlify\/shared\/role-studio-v2-bank/);
  }
  for (const file of output.outputFiles.filter(f => f.path.endsWith('.js'))) {
    assert.doesNotMatch(file.text,/dimension_weights|sort_key|missing_owner|conditional_criteria|requires-medical-review|requires-pr-review/);
  }
});
