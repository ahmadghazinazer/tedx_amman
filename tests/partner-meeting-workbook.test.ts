import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { audienceModel2025 as model } from '../netlify/shared/audience-model-2025';
import { audienceSourceNote2025 } from '../src/content/audienceModel';
import { suggestedSelection, summarizeCommunity, type CommunitySelection } from '../src/content/partnerCommunityFit';
import { PARTNER_SECTORS_2025 } from '../src/content/partnerPresentation2025';
import { buildPartnerWorkbook } from '../src/pages/admin/partnerMeetingWorkbook';

const sector = PARTNER_SECTORS_2025.find(row => row.id === 'technology')!;

async function readExport(selection: CommunitySelection, benchmarkPercent?: number) {
  const community = summarizeCommunity(model, selection);
  const blob = await buildPartnerWorkbook({
    model, community, selection, sector, benchmarkPercent,
    partnerName: '=Partner()', targetAudience: '@Priority',
  });
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await blob.arrayBuffer());
  const brief = book.getWorksheet('Meeting brief')!;
  const data = book.getWorksheet('Audience data')!;
  return { brief, data, community, portrait: book.getWorksheet('Community portrait')! };
}

test('the XLSX reopens with literal meeting inputs and traceable numeric audience shares', async () => {
  const { brief, data, community, portrait } = await readExport(suggestedSelection(model, sector.id), 0);
  assert.equal(brief.getCell('A4').type, ExcelJS.ValueType.String);
  assert.match(brief.getCell('A4').text, /^=Partner\(\)/);
  assert.match(brief.getCell('A5').text, /@Priority/);
  assert.equal(data.getCell('B4').value, model.total);
  assert.match(brief.getCell('A1').text, /Demo data/);
  assert.match(data.getCell('A1').text, /Demo data/);
  assert.match(portrait.getCell('A1').text, /Demo data/);
  assert.equal(brief.getCell('A8').result, model.total);
  assert.equal(brief.getCell('B8').result, community.count);
  assert.equal(brief.getCell('C8').result, community.share);
  assert.equal(brief.getCell('D8').value, 0);
  assert.equal(brief.getCell('D9').result, community.share * 100);
  assert.equal(brief.getCell('A8').formula, "'Audience data'!B4");
  assert.equal(data.views[0].state, 'frozen');
  assert.ok(data.autoFilter);
  assert.equal(brief.getCell('A14').result, [...community.rows].sort((a, b) => b.count - a.count)[0].label);
  assert.equal(data.getCell('A5').text, audienceSourceNote2025(model.reportPeriod).map(segment => segment.text).join(''));
  const credits: string[] = [];
  for (const sheet of [portrait, brief, data]) {
    sheet.eachRow(row => row.eachCell(cell => {
      if (cell.master === cell && /Synthetic demonstration data/.test(cell.text)) {
        credits.push(sheet.name + '!' + cell.address);
      }
    }));
  }
  assert.deepEqual(credits, ['Audience data!A5']);
});

test('the XLSX exports an empty community and an omitted benchmark distinctly', async () => {
  const { brief } = await readExport({ dimension: 'age', ids: [] });
  assert.equal(brief.getCell('B8').result, 0);
  assert.equal(brief.getCell('C8').result, 0);
  assert.equal(brief.getCell('D8').value, 'Not supplied');
  assert.equal(brief.getCell('A14').text, 'No audience groups selected.');
  assert.equal(brief.getCell('D9').formula, 'IF(ISNUMBER(D8),(C8-D8)*100,"")');
});

test('the community portrait uses demonstration figures and explicit subgroup bases', async () => {
  const { portrait } = await readExport({ dimension: 'age', ids: [] });
  const value = (label: string) => {
    const row = portrait.getRows(1, portrait.rowCount)?.find(item => item.getCell(1).result === label);
    assert.ok(row, 'Expected portrait row: ' + label);
    return [row.getCell(2).result, row.getCell(3).result, row.getCell(4).result];
  };
  assert.deepEqual(value('Students from Demo University A'), [33, 80, 33 / 80]);
  assert.deepEqual(value('Technology & telecommunications affiliates'), [38, 130, 38 / 130]);
  assert.deepEqual(value('Executive-level attendees'), [43, 240, 43 / 240]);
  assert.deepEqual(value('Female attendees'), [121, 240, 121 / 240]);
  assert.ok(portrait.conditionalFormattings.length >= 7);
});
