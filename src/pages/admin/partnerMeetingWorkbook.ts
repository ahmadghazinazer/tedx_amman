import ExcelJS from 'exceljs';
import { communityRows, type CommunityDimension } from '../../content/partnerCommunityFit';
import { PARTNER_PRESENTATION_2025 } from '../../content/partnerPresentation2025';
import type { PartnerMeetingReport } from './partnerMeetingReport';
import { audienceDemoNotice, audienceSourceNote2025, type AudienceModelRow } from '../../content/audienceModel';

const dark = 'FF201D22';
const ink = 'FF302A30';
const red = 'FFB52A24';
const white = 'FFFFFFFF';
const paper = 'FFF7F4F1';
const blue = 'FF225D76';
const percentFormat = '0.00%';
const integerFormat = '#,##0';
const dimensions: Record<CommunityDimension, string> = {
  affiliation: 'Affiliation', age: 'Age', geography: 'Geography',
};

function styleCell(cell: ExcelJS.Cell, background: string, color = ink, size = 11, bold = false) {
  cell.font = { name: 'Calibri', size, bold, color: { argb: color } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: background } };
  cell.alignment = { vertical: 'middle', indent: 1, wrapText: true };
}

function band(sheet: ExcelJS.Worksheet, row: number, text: string | ExcelJS.CellRichTextValue, background: string, color: string, size: number, height: number) {
  sheet.mergeCells(row, 1, row, 4);
  const cell = sheet.getCell(row, 1);
  cell.value = text;
  styleCell(cell, background, color, size, true);
  sheet.getRow(row).height = height;
}

function tableHeader(sheet: ExcelJS.Worksheet, row: number, labels: string[]) {
  const header = sheet.getRow(row);
  header.values = labels;
  header.height = 28;
  header.eachCell(cell => styleCell(cell, dark, white, 10, true));
}

function shareBars(sheet: ExcelJS.Worksheet, ref: string) {
  // ExcelJS writes the native data-bar colour but omits it from its type declaration.
  const rule: ExcelJS.DataBarRuleType & {color: Partial<ExcelJS.Color>} = {
    type: 'dataBar', priority: 1, gradient: true, color: { argb: 'FFF2ABA4' },
    cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }],
  };
  sheet.addConditionalFormatting({ ref, rules: [rule] });
}

function setupSheet(sheet: ExcelJS.Worksheet, widths: number[], freezeRows = 0) {
  sheet.columns = widths.map(width => ({ width }));
  sheet.views = [freezeRows ? { state: 'frozen', ySplit: freezeRows, showGridLines: false } : { showGridLines: false }];
  sheet.properties.defaultRowHeight = 21;
  sheet.pageSetup = {
    paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0,
    margins: { left: .4, right: .4, top: .5, bottom: .5, header: .2, footer: .2 },
  };
}

export async function buildPartnerWorkbook(report: PartnerMeetingReport): Promise<Blob> {
  const { model, community, selection, sector, partnerName, targetAudience, benchmarkPercent } = report;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TEDxAmman';
  workbook.title = model.reportingBasis === 'demonstration' ? audienceDemoNotice : '2025 sponsor audience report';
  workbook.calcProperties.fullCalcOnLoad = true;
  const portrait = workbook.addWorksheet('Community portrait', { properties: { tabColor: { argb: red } } });
  const brief = workbook.addWorksheet('Meeting brief', { properties: { tabColor: { argb: red } } });
  const data = workbook.addWorksheet('Audience data', { properties: { tabColor: { argb: blue } } });
  setupSheet(brief, [40, 19, 21, 24]);
  setupSheet(data, [21, 53, 17, 18], 7);
  band(data, 1, model.reportingBasis === 'demonstration' ? 'TEDxAmman / 2025 · Demo data' : 'TEDxAmman / 2025', dark, white, 12, 27);
  band(data, 2, 'Audience data', dark, white, 23, 42);
  data.getRow(3).height = 8;
  data.getCell('A4').value = 'Total attendance';
  data.getCell('B4').value = model.total;
  styleCell(data.getCell('A4'), paper, ink, 11, true);
  styleCell(data.getCell('B4'), paper, red, 15, true);
  data.getCell('B4').numFmt = integerFormat;
  data.getRow(4).height = 29;
  const source = { richText: audienceSourceNote2025(model.reportPeriod).map(segment => ({
    text: segment.text, font: { name: 'Calibri', size: 10, bold: Boolean(segment.bold), color: { argb: ink } },
  })) };
  band(data, 5, source, white, ink, 10, 78);
  data.getRow(6).height = 8;
  tableHeader(data, 7, ['View', 'Audience group', 'Attendees', 'Share of event']);
  const sourceRows = new Map<string, number>();
  const sourceViews = [
    ...(Object.keys(dimensions) as CommunityDimension[]).map(id => ({
      id, label: dimensions[id], rows: communityRows(model, id),
    })),
    { id: 'primary', label: 'Primary audience', rows: model.primary },
    { id: 'gender', label: 'Reported gender', rows: model.gender },
    { id: 'geo-summary', label: 'Geographic summary', rows: model.geography },
    { id: 'schools', label: 'School', rows: model.schools },
    { id: 'roles', label: 'Reported role', rows: model.vip.flatMap(group => group.roles) },
    ...model.industries.map(sector => ({ id: 'employer-' + sector.id, label: sector.label, rows: sector.organizations })),
  ];
  for (const view of sourceViews) {
    for (const group of view.rows) {
      const row = data.addRow([view.label, group.label, group.count]);
      row.getCell(4).value = {
        formula: `IF($B$4>0,C${row.number}/$B$4,0)`,
        result: model.total > 0 ? group.count / model.total : 0,
      };
      row.eachCell(cell => styleCell(cell, row.number % 2 ? paper : white));
      row.height = group.label.length > 44 ? 34 : 23;
      row.getCell(3).numFmt = integerFormat;
      row.getCell(4).numFmt = percentFormat;
      sourceRows.set(view.id + '/' + group.id, row.number);
    }
  }
  setupSheet(portrait, [46, 17, 19, 21], 2);
  band(portrait, 1, model.reportingBasis === 'demonstration' ? 'TEDxAmman / 2025 · Demo data' : 'TEDxAmman / 2025', dark, white, 12, 27);
  band(portrait, 2, 'Who was in the room?', dark, white, 25, 45);
  const students = model.universities.reduce((sum, row) => sum + row.count, 0);
  const nonStudents = model.industries.reduce((sum, row) => sum + row.count, 0);
  const all = "'Audience data'!$B$4";
  const affiliations = communityRows(model, 'affiliation');
  const sections: { title: string; view: string; rows: AudienceModelRow[]; base: number; localBase?: boolean }[] = [
    { title: 'Primary audience groups', view: 'primary', rows: model.primary, base: model.total },
    { title: 'University representation', view: 'affiliation', rows: affiliations.filter(row => row.id.startsWith('university-')), base: students, localBase: true },
    { title: 'Non-student affiliations', view: 'affiliation', rows: affiliations.filter(row => row.id.startsWith('industry-')), base: nonStudents, localBase: true },
    { title: 'Age groups', view: 'age', rows: communityRows(model, 'age'), base: model.total },
    { title: 'Reported gender', view: 'gender', rows: model.gender, base: model.total },
    { title: 'Geographic participation', view: 'geo-summary', rows: model.geography, base: model.total },
    { title: 'Leadership roles', view: 'roles', rows: model.vip.flatMap(group => group.roles), base: model.total },
  ];
  for (const [index, section] of sections.entries()) {
    const top = portrait.rowCount + 2;
    band(portrait, top, section.title, index % 2 ? blue : red, white, 13, 27);
    tableHeader(portrait, top + 1, ['Community', 'Attendees', 'Population base', 'Share of base']);
    const first = top + 2;
    const last = first + section.rows.length - 1;
    const baseFormula = section.localBase ? `SUM($B$${first}:$B$${last})` : all;
    for (const group of section.rows) {
      const source = sourceRows.get(section.view + '/' + group.id);
      if (source === undefined) throw new Error('Audience chart source is missing.');
      const row = portrait.addRow([
        { formula: `'Audience data'!B${source}`, result: group.label },
        { formula: `'Audience data'!C${source}`, result: group.count },
        { formula: baseFormula, result: section.base },
      ]);
      row.getCell(4).value = { formula: `IF(C${row.number}>0,B${row.number}/C${row.number},0)`, result: section.base ? group.count / section.base : 0 };
      row.eachCell(cell => styleCell(cell, row.number % 2 ? paper : white));
      row.getCell(2).numFmt = integerFormat;
      row.getCell(3).numFmt = integerFormat;
      row.getCell(4).numFmt = percentFormat;
      row.height = group.label.length > 37 ? 33 : 22;
    }
    if (last >= first) shareBars(portrait, `D${first}:D${last}`);
  }
  portrait.pageSetup.printArea = `A1:D${portrait.rowCount}`;
  data.autoFilter = { from: 'A7', to: `D${data.rowCount}` };
  if (data.rowCount > 7) shareBars(data, `D8:D${data.rowCount}`);
  data.pageSetup.printTitlesRow = '7:7';
  data.pageSetup.printArea = `A1:D${data.rowCount}`;

  band(brief, 1, model.reportingBasis === 'demonstration' ? 'TEDxAmman / 2025 · Demo data' : 'TEDxAmman / 2025', dark, white, 12, 27);
  band(brief, 2, 'Sponsor audience report', dark, white, 25, 45);
  band(brief, 3, `${PARTNER_PRESENTATION_2025.date}  ·  ${PARTNER_PRESENTATION_2025.location}`, dark, 'FFE4DCE0', 11, 25);
  const meeting = [partnerName.trim(), sector.label].filter(Boolean).join('  ·  ');
  band(brief, 4, meeting, paper, red, 14, meeting.length > 65 ? 46 : 31);
  if (targetAudience.trim()) {
    band(brief, 5, 'Priority audience  ·  ' + targetAudience.trim(), paper, ink, 11, targetAudience.length > 75 ? 41 : 28);
  } else {
    brief.getRow(5).height = 9;
  }
  brief.getRow(6).height = 8;
  tableHeader(brief, 7, ['2025 attendance', 'Selected attendees', 'Share of event', 'Sponsor-reported share']);
  const firstGroup = 14;
  const groups = [...community.rows].sort((a, b) => b.count - a.count);
  const lastGroup = firstGroup + Math.max(1, groups.length) - 1;
  const metrics = brief.getRow(8);
  metrics.values = [
    { formula: "'Audience data'!B4", result: model.total },
    { formula: `SUM(B${firstGroup}:B${lastGroup})`, result: community.count },
    { formula: 'IF(A8>0,B8/A8,0)', result: community.share },
    benchmarkPercent === undefined ? 'Not supplied' : benchmarkPercent / 100,
  ];
  metrics.height = 42;
  metrics.eachCell((cell, col) => {
    const missing = col === 4 && benchmarkPercent === undefined;
    styleCell(cell, col === 4 ? 'FFE6F0F3' : paper, col === 4 ? blue : red, missing ? 12 : 24, true);
    cell.numFmt = col < 3 ? integerFormat : percentFormat;
  });
  brief.getRow(9).height = 26;
  brief.mergeCells('A9:C9');
  brief.getCell('A9').value = 'TEDxAmman share minus sponsor-reported share';
  styleCell(brief.getCell('A9'), white, ink, 10);
  brief.getCell('D9').value = {
    formula: 'IF(ISNUMBER(D8),(C8-D8)*100,"")',
    result: benchmarkPercent === undefined ? '' : community.share * 100 - benchmarkPercent,
  };
  styleCell(brief.getCell('D9'), white, blue, 12, true);
  brief.getCell('D9').numFmt = '+0.00" pp";-0.00" pp";0.00" pp"';
  brief.getRow(10).height = 9;
  band(brief, 11, `Selected community  /  ${dimensions[selection.dimension]}`, red, white, 14, 29);
  band(brief, 12, 'Event share uses total 2025 attendance. Group mix uses the selected community.', white, ink, 10, 25);
  tableHeader(brief, 13, ['Audience group', 'Attendees', 'Share of event', 'Group mix']);

  groups.forEach((group, index) => {
    const row = brief.getRow(firstGroup + index);
    const source = sourceRows.get(selection.dimension + '/' + group.id);
    if (source === undefined) throw new Error('Selected group is missing from the audience data.');
    row.values = [
      { formula: `'Audience data'!B${source}`, result: group.label },
      { formula: `'Audience data'!C${source}`, result: group.count },
      { formula: `'Audience data'!D${source}`, result: model.total > 0 ? group.count / model.total : 0 },
      { formula: `IF($B$8>0,B${row.number}/$B$8,0)`, result: community.count > 0 ? group.count / community.count : 0 },
    ];
    row.eachCell(cell => styleCell(cell, index % 2 ? paper : white));
    row.height = group.label.length > 35 ? 36 : 24;
    row.getCell(2).numFmt = integerFormat;
    row.getCell(3).numFmt = percentFormat;
    row.getCell(4).numFmt = percentFormat;
  });
  if (groups.length) shareBars(brief, `C${firstGroup}:C${lastGroup}`);
  else band(brief, firstGroup, 'No audience groups selected.', paper, ink, 11, 26);

  brief.getRow(lastGroup + 1).height = 10;
  band(brief, lastGroup + 2, 'Partnership discussion', dark, white, 14, 29);
  const proposals = [['Proposed offstage activity', sector.activation], ['How to measure it', sector.measurement]];
  proposals.forEach(([label, value], index) => {
    const row = lastGroup + 3 + index;
    brief.getCell(row, 1).value = label;
    styleCell(brief.getCell(row, 1), paper, ink, 11, true);
    brief.mergeCells(row, 2, row, 4);
    brief.getCell(row, 2).value = value;
    styleCell(brief.getCell(row, 2), white);
    brief.getRow(row).height = Math.max(39, Math.ceil(value.length / 57) * 17 + 8);
  });
  brief.pageSetup.printArea = `A1:D${lastGroup + 4}`;
  brief.pageSetup.fitToHeight = 1;
  const bytes = await workbook.xlsx.writeBuffer();
  return new Blob([bytes as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
