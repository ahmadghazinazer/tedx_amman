import assert from 'node:assert/strict';
import test from 'node:test';
import { audienceModel2025 as model } from '../netlify/shared/audience-model-2025';
import { communityRows, suggestedSelection, summarizeCommunity } from '../src/content/partnerCommunityFit';
import { PARTNER_SECTORS_2025 } from '../src/content/partnerPresentation2025';

test('each audience dimension partitions the full room once', () => {
  for (const dimension of ['affiliation', 'age', 'geography'] as const) {
    const rows = communityRows(model, dimension);
    const ids = rows.map(row => row.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual(summarizeCommunity(model, { dimension, ids }), { rows, count: model.total, share: 1 });
  }
  const affiliations = communityRows(model, 'affiliation');
  const expected = [
    ...model.universities.map(row => [`university-${row.id}`, row.count]),
    ['school', model.schools.reduce((total, row) => total + row.count, 0)],
    ...model.industries.map(row => [`industry-${row.id}`, row.count]),
  ];
  assert.deepEqual(affiliations.map(row => [row.id, row.count]), expected);
  assert.equal(affiliations.find(row => row.id === 'university-campus-a')?.label, 'Students from Demo University A');
});

test('geography includes Jordan, named foreign country rows and a single combined four-country group', () => {
  const jordan = model.geography.find(row => row.id === 'jordan')!;
  const mena = model.international.find(row => row.id === 'mena')!;
  const canada = model.international.find(row => row.id === 'canada')!;
  assert.deepEqual(communityRows(model, 'geography'), [jordan, ...model.international]);
  assert.deepEqual(summarizeCommunity(model, { dimension: 'geography', ids: ['canada'] }), {
    rows: [canada], count: canada.count, share: canada.count / model.total,
  });
  const selected = summarizeCommunity(model, { dimension: 'geography', ids: ['mena', 'canada', 'other-international'] });
  assert.deepEqual(selected.rows, [mena, canada]);
  assert.equal(selected.count, mena.count + canada.count);
  const partial = { ...model, international: [canada] };
  assert.deepEqual(communityRows(partial, 'geography'), [jordan, canada]);
  assert.deepEqual(suggestedSelection(partial, 'international'), { dimension: 'geography', ids: ['canada'] });
  const empty = { ...model, geography: [], international: [] };
  assert.deepEqual(communityRows(empty, 'geography'), []);
  assert.deepEqual(suggestedSelection(empty, 'international'), { dimension: 'geography', ids: [] });
});

test('selections ignore unknown, repeated and cross-dimension IDs and use the whole audience as denominator', () => {
  const selection = { dimension: 'affiliation' as const, ids: ['industry-finance', 'industry-finance', 'missing', 'age-18-24'] };
  const summary = summarizeCommunity(model, selection);
  const finance = model.industries.find(row => row.id === 'finance')!;
  assert.deepEqual(summary.rows.map(row => row.id), ['industry-finance']);
  assert.equal(summary.count, finance.count);
  assert.equal(summary.share, finance.count / model.total);

  const empty = { rows: [], count: 0, share: 0 };
  assert.deepEqual(summarizeCommunity(model, { dimension: 'age', ids: [] }), empty);
  assert.deepEqual(summarizeCommunity(model, { dimension: 'geography', ids: selection.ids }), empty);
  assert.deepEqual(summarizeCommunity({ ...model, total: 0, age: [] }, { dimension: 'age', ids: ['age-18-24'] }), empty);
});

test('meeting presets select available groups from a single dimension', () => {
  for (const { id } of PARTNER_SECTORS_2025) {
    const suggested = suggestedSelection(model, id);
    assert.deepEqual(summarizeCommunity(model, suggested).rows.map(row => row.id), suggested.ids);
    if (id !== 'b2b') assert.ok(suggested.ids.length);
  }
  const education = summarizeCommunity(model, suggestedSelection(model, 'education'));
  assert.equal(education.count, model.primary.filter(row => ['university', 'school'].includes(row.id))
    .reduce((total, row) => total + row.count, 0));
  assert.deepEqual(suggestedSelection(model, 'technology').ids,
    ['university-campus-a', 'university-campus-b', 'university-campus-c', 'industry-technology']);
  const international = summarizeCommunity(model, suggestedSelection(model, 'international'));
  assert.equal(international.count, model.international.reduce((total, row) => total + row.count, 0));
  assert.deepEqual(suggestedSelection(model, 'b2b').ids, []);
  const available = { ...model, industries: model.industries.filter(row => row.id !== 'technology') };
  assert.deepEqual(suggestedSelection(available, 'fintech').ids, ['industry-finance']);
});
