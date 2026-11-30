import type { AudienceModel2025, AudienceModelRow } from '../../content/audienceModel';
import { colors, type ReportCanvas } from './fullReportCanvas';

const left = 40;
const width = 515;
const whole = new Intl.NumberFormat('en-US');
const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (n: number) => whole.format(n);
const pct = (n: number, base: number) => percent.format(n / base);
const sum = (rows: readonly AudienceModelRow[]) => rows.reduce((n, row) => n + row.count, 0);

function byId<T extends AudienceModelRow>(rows: readonly T[], id: string): T {
  const row = rows.find(item => item.id === id);
  if (!row) throw new Error('Missing audience category: ' + id);
  return row;
}

function eyebrow(r: ReportCanvas, label: string, x: number, y: number, w: number, color: string = colors.muted) {
  r.text(label.toUpperCase(), x, y, w, 8, { bold: true, spacing: .65, color });
}

function figure(r: ReportCanvas, value: string, label: string, x: number, y: number, w: number, color: string = colors.ink) {
  r.text(value, x, y, w, 34, { bold: true, color });
  r.text(label, x + 1, y + 41, w - 1, 10, { color: colors.muted });
}

function stack(r: ReportCanvas, values: readonly number[], palette: string[], x: number, y: number, w: number, h: number) {
  const total = values.reduce((acc, n) => acc + n, 0);
  let start = x;
  values.forEach((n, i) => {
    const span = i === values.length - 1 ? x + w - start : w * n / total;
    if (span > 0) r.rect(start, y, span, h, palette[i]);
    start += span;
  });
}

function panel(r: ReportCanvas, y: number, label: string, body: string) {
  r.rect(left, y, width, 72, colors.pale);
  r.rect(left, y, 3, 72, colors.teal);
  eyebrow(r, label, left + 13, y + 12, width - 27, colors.teal);
  r.text(body, left + 13, y + 30, width - 27, 10.5);
}

interface ChartTable {
  rows: readonly AudienceModelRow[];
  y: number;
  step: number;
  base: number;
  total?: number;
  groupHeading: string;
  color: string;
  labelHeading?: string;
}

function chartTable(r: ReportCanvas, { rows, y, step, base, total, groupHeading, color, labelHeading = 'Affiliation' }: ChartTable) {
  const barX = total ? 265 : 273;
  const barWidth = total ? 59 : 104;
  const countX = total ? 326 : 385;
  const groupX = total ? 388 : 454;
  const groupWidth = total ? 80 : 101;
  const rowFont = step < 23 ? 9 : 10;
  const max = Math.max(1, ...rows.map(row => row.count));
  eyebrow(r, labelHeading, left, y, barX - left - 8);
  r.text('Relative count', barX, y, barWidth, 8, { bold: true, color: colors.muted });
  r.text('Count', countX, y, 49, 8.5, { bold: true, color: colors.muted, align: 'right' });
  r.text(groupHeading, groupX, y, groupWidth, 8.5, { bold: true, color: colors.muted, align: 'right' });
  if (total) r.text('Of event', 482, y, 73, 8.5, { bold: true, color: colors.muted, align: 'right' });
  r.rule(left, y + 15, width, colors.line);
  rows.forEach((row, i) => {
    const top = y + 22 + i * step;
    r.text(row.label, left, top, barX - left - 7, rowFont);
    r.rect(barX, top + 3.5, barWidth, 4, colors.pale);
    if (row.count > 0) r.rect(barX, top + 3.5, barWidth * row.count / max, 4, color);
    r.text(fmt(row.count), countX, top, 49, rowFont, { bold: true, align: 'right' });
    r.text(pct(row.count, base), groupX, top, groupWidth, rowFont, { align: 'right', color: colors.muted });
    if (total) r.text(pct(row.count, total), 482, top, 73, rowFont, { align: 'right', color: colors.muted });
  });
  return y + 22 + rows.length * step;
}

function composition(r: ReportCanvas, m: AudienceModel2025) {
  const students = sum(m.universities) + sum(m.schools);
  const nonStudents = sum(m.industries);
  const combined = students + byId(m.industries, 'technology').count;
  const palette = [colors.red, colors.gold, colors.teal, '#647789', '#B5B9B3'];
  r.page('Audience composition', 'Who filled the theatre?', 'The five primary groups count every attendee once.');
  figure(r, fmt(students), 'Students  /  ' + pct(students, m.total) + ' of the event', left, 161, 245, colors.red);
  figure(r, fmt(nonStudents), 'Non-students  /  ' + pct(nonStudents, m.total) + ' of the event', 308, 161, 247, colors.teal);
  stack(r, m.primary.map(row => row.count), palette, left, 249, width, 40);
  eyebrow(r, 'Primary group', left, 312, 260);
  r.text('Attendees', 344, 312, 83, 9, { bold: true, color: colors.muted, align: 'right' });
  r.text('Of all ' + fmt(m.total), 430, 312, 125, 9, { bold: true, color: colors.muted, align: 'right' });
  m.primary.forEach((row, i) => {
    const y = 345 + i * 42;
    r.rule(left, y - 11, width, colors.line);
    r.rect(left, y + 2, 9, 9, palette[i]);
    r.text(row.label, left + 17, y, 280, 12);
    r.text(fmt(row.count), 342, y - 1, 85, 14, { bold: true, align: 'right' });
    r.text(pct(row.count, m.total), 435, y, 120, 12, { align: 'right' });
  });
  r.rect(left, 563, width, 114, colors.ink);
  eyebrow(r, 'Education and technology', left + 17, 577, width - 34, colors.white);
  r.text(pct(combined, m.total), left + 16, 599, 164, 35, { bold: true, color: colors.white });
  r.text(fmt(combined) + ' attendees were university students, school students or technology and telecom affiliates. These three groups count each person once.', 222, 600, 315, 11, { color: colors.white });
}

function demographics(r: ReportCanvas, m: AudienceModel2025) {
  const age = (id: string) => byId(m.age, 'age-' + id).count;
  const youngAdults = age('18-24') + age('25-34');
  r.page('Audience profile', 'Age and gender', fmt(youngAdults) + ' attendees were aged 18–34, accounting for ' + pct(youngAdults, m.total) + ' of the full audience.');
  eyebrow(r, 'Age groups', left, 164, width);
  const baseline = 373;
  const highest = Math.max(...m.age.map(row => row.count));
  const column = width / m.age.length;
  m.age.forEach((row, i) => {
    const x = left + i * column;
    const h = 147 * row.count / highest;
    const color = ['age-18-24', 'age-25-34'].includes(row.id) ? colors.red : '#85938D';
    r.rect(x + 17, baseline - h, column - 34, h, color);
    r.text(fmt(row.count), x, baseline - h - 21, column, 12, { bold: true, align: 'center' });
    r.text(row.label, x, baseline + 9, column, 10, { bold: true, align: 'center' });
    r.text(pct(row.count, m.total), x, baseline + 25, column, 9, { color: colors.muted, align: 'center' });
  });
  r.rule(left, baseline, width, colors.muted);
  eyebrow(r, 'Selected age ranges', left, 434, width);
  const ages = [
    ['18–34', youngAdults],
    ['18–44', youngAdults + age('35-44')],
    ['16–44', m.total - age('45-70')],
  ] as const;
  ages.forEach(([label, count], i) => {
    const x = left + i * 174;
    r.rule(x, 453, 155, colors.line);
    r.text(label + ' years', x, 460, 155, 10, { bold: true });
    r.text(fmt(count) + '  /  ' + pct(count, m.total), x, 477, 155, 11, { color: colors.teal });
  });
  eyebrow(r, 'Reported gender', left, 553, width);
  stack(r, m.gender.map(row => row.count), [colors.teal, colors.gold], left, 579, width, 22);
  m.gender.forEach((row, i) => {
    const x = i === 0 ? left : 303;
    r.text(row.label, x, 616, 240, 12, { bold: true });
    r.text(fmt(row.count) + '  /  ' + pct(row.count, m.total), x, 638, 240, 15);
  });
  r.text('All percentages on this page use the ' + fmt(m.total) + ' attendees. Gender categories are reproduced as reported.', left, 700, width, 9, { color: colors.muted });
}

function universities(r: ReportCanvas, m: AudienceModel2025) {
  const base = sum(m.universities);
  const core = sum(m.universities.slice(0, 3));
  const topCampus = m.universities[0];
  r.page('Education', 'University communities', 'University students made up ' + pct(base, m.total) + ' of the sample audience.');
  r.photo('audience-smiles', left, 162, 244, 121);
  r.text('TEDxAmman 2025 audience  /  Event archive', left, 290, 244, 8, { color: colors.muted });
  figure(r, fmt(base), 'University students across the reported institutions', 307, 178, 245, colors.red);
  chartTable(r, { rows: m.universities, y: 327, step: 38, base, total: m.total, groupHeading: 'Of university group', color: colors.red, labelHeading: 'University' });
  r.text('In each table, the longest relative-count bar marks the largest headcount. Percentage columns name their population.', left, 531, width, 8.5, { color: colors.muted });
  panel(r, 561, 'Three campus communities', 'The three largest campus groups account for ' + fmt(core) + ' attendees, or ' + pct(core, base) + ' of university students. Students across all degree programmes are included.');
  if (topCampus) r.text(topCampus.label + ' has ' + fmt(topCampus.count) + ' sample students, or ' + pct(topCampus.count, base) + ' of the university group.', left, 663, width, 11);
}

function schools(r: ReportCanvas, m: AudienceModel2025) {
  const base = sum(m.schools);
  const largest = sum(m.schools.slice(0, 3));
  r.page('Education', 'The Grade 11–12 audience', fmt(base) + ' school students attended. The three largest sample school groups account for ' + pct(largest, base) + ' of this group.');
  chartTable(r, { rows: m.schools, y: 168, step: 32, base, total: m.total, groupHeading: 'Of school group', color: colors.gold, labelHeading: 'School' });
  r.rule(left, 393, width, colors.line);
  eyebrow(r, 'Age among school attendees', left, 412, width);
  stack(r, m.schoolAgeAllocation.map(row => row.count), [colors.teal, colors.gold], left, 463, 280, 26);
  m.schoolAgeAllocation.forEach((row, i) => {
    const y = 512 + i * 47;
    r.rect(left, y + 1, 8, 8, i === 0 ? colors.teal : colors.gold);
    r.text(row.label, left + 16, y, 255, 11, { bold: true });
    r.text(fmt(row.count) + ' students  /  ' + pct(row.count, base), left + 16, y + 17, 255, 10, { color: colors.muted });
  });
  r.photo('regionalWorkshop', 349, 448, 206, 154.5);
  r.text('TEDx Regional Workshop: Jordan  /  2025 archive', 349, 609, 206, 8, { color: colors.muted });
}

function industries(r: ReportCanvas, m: AudienceModel2025) {
  const base = sum(m.industries);
  const techFinance = byId(m.industries, 'technology').count + byId(m.industries, 'finance').count;
  const topThree = techFinance + byId(m.industries, 'consulting').count;
  r.page('Sector affiliations', 'The non-student audience', 'The report groups all ' + fmt(base) + ' non-students by organizational affiliation. Technology and telecommunications was the largest sector.');
  figure(r, fmt(techFinance), pct(techFinance, base) + ' in technology, telecom and finance', left, 165, 245, colors.teal);
  figure(r, fmt(topThree), pct(topThree, base) + ' when consulting is included', 309, 165, 246);
  chartTable(r, { rows: [...m.industries].sort((a, b) => b.count - a.count), y: 262, step: 34, base, total: m.total, groupHeading: 'Of non-students', color: colors.teal, labelHeading: 'Sector' });
}

function technology(r: ReportCanvas, m: AudienceModel2025) {
  const sector = byId(m.industries, 'technology');
  const base = sum(m.industries);
  r.page('Employer detail', 'Technology and telecom', fmt(sector.count) + ' attendees were affiliated with technology and telecommunications organizations. The percentages below use the ' + fmt(base) + ' non-students.');
  chartTable(r, { rows: sector.organizations, y: 164, step: 17, base, groupHeading: 'Of non-students', color: colors.teal, labelHeading: 'Organization' });
  r.rule(left, 449, width, colors.line);
  eyebrow(r, 'Technology communities', left, 462, width);
  m.technologyFocus.forEach((row, i) => {
    const x = left + (i % 2) * 265;
    const y = 490 + Math.floor(i / 2) * 65;
    r.text(row.label, x, y, 244, 10, { bold: true, color: colors.teal });
    r.text(row.organizations, x, y + 16, 244, 9.5);
  });
}

function otherAffiliations(r: ReportCanvas, m: AudienceModel2025) {
  const base = sum(m.industries);
  const finance = byId(m.industries, 'finance');
  const consulting = byId(m.industries, 'consulting');
  const other = m.industries.filter(s => !['technology', 'finance', 'consulting'].includes(s.id));
  r.page('Employer detail', 'Beyond technology', 'Banking, advisory, travel, education and other institutions were represented. Shares below use the ' + fmt(base) + ' non-student attendees.');
  const groups = [
    { label: finance.label, count: finance.count, rows: finance.organizations, y: 164 },
    { label: consulting.label, count: consulting.count, rows: consulting.organizations, y: 304 },
    { label: 'Other corporate and institutional affiliations', count: sum(other), rows: other.flatMap(s => s.organizations), y: 444 },
  ];
  groups.forEach(({ label, count, rows, y }) => {
    r.text(label, left, y, 352, 14, { bold: true });
    r.text(fmt(count) + '  /  ' + pct(count, base), 399, y + 2, 156, 10, { bold: true, align: 'right', color: colors.teal });
    chartTable(r, { rows, y: y + 27, step: 20, base, groupHeading: 'Of non-students', color: colors.gold, labelHeading: 'Organization' });
  });
}

function geographicMap(r: ReportCanvas, m: AudienceModel2025) {
  const international = sum(m.international);
  const mapY = 174;
  const height = 206;
  r.page('Geographic participation', fmt(m.namedForeignCountries) + ' countries beyond Jordan', 'The map locates the reported communities. The chart shows where the ' + fmt(international) + ' attendees from outside Jordan came from.');
  r.photo('world-map', left, mapY, width, height);
  // Label positions are in points relative to the undistorted Natural Earth map.
  const pins = [
    { label: 'North America', longitude: -100, latitude: 47, labelX: 46, labelY: 16, labelW: 83, lineX: 101, lineY: 31 },
    { label: 'Europe', longitude: 6, latitude: 49, labelX: 205, labelY: 16, labelW: 52, lineX: 251, lineY: 31 },
    { label: 'Jordan', longitude: 36, latitude: 31, labelX: 226, labelY: 96, labelW: 53, lineX: 279, lineY: 103 },
    { label: 'Four-country group', longitude: 49, latitude: 25, labelX: 363, labelY: 66, labelW: 104, lineX: 363, lineY: 74 },
    { label: 'Sudan', longitude: 30, latitude: 15, labelX: 321, labelY: 136, labelW: 46, lineX: 332, lineY: 136 },
  ];
  for (const pin of pins) {
    const x = left + width * (pin.longitude + 180) / 360;
    const y = mapY + height * (85 - pin.latitude) / 144;
    r.doc.save().lineWidth(.9).moveTo(x, y).lineTo(left + pin.lineX, mapY + pin.lineY).stroke('#F6CBB1')
      .circle(x, y, 3.3).fillAndStroke('#FF8266', '#FFFFFF').restore();
    r.rect(left + pin.labelX, mapY + pin.labelY, pin.labelW, 16, '#1D2222');
    r.text(pin.label, left + pin.labelX, mapY + pin.labelY + 3, pin.labelW, 8.2, { bold: true, align: 'center', color: colors.white });
  }
  r.text('International communities by reported origin', left, 430, width, 16, { bold: true });
  const regions = [
    { id: 'mena', label: 'UAE, Qatar, Iraq and Saudi Arabia', ids: ['mena'] },
    { id: 'north-america', label: 'North America', ids: ['us', 'canada'] },
    { id: 'europe', label: 'Europe', ids: ['spain', 'uk', 'italy', 'germany'] },
    { id: 'sudan', label: 'Sudan', ids: ['sudan'] },
  ];
  const rows = regions.map(region => ({
    id: region.id, label: region.label, count: region.ids.reduce((n, id) => n + byId(m.international, id).count, 0),
  }));
  chartTable(r, { rows, y: 462, step: 32, base: international, groupHeading: 'Of international', color: colors.teal, labelHeading: 'Regional grouping' });
  panel(r, 643, 'How to read the map', 'North America combines the United States and Canada. Europe combines Spain, the United Kingdom, Italy and Germany.');
}

function geography(r: ReportCanvas, m: AudienceModel2025) {
  const international = sum(m.international);
  const jordan = byId(m.geography, 'jordan').count;
  const regional = byId(m.international, 'mena').count;
  r.page('Geographic participation', 'Where attendees came from', fmt(international) + ' attendees were reported from ' + fmt(m.namedForeignCountries) + ' countries outside Jordan. Together they made up ' + pct(international, m.total) + ' of attendance.');
  const groups = [
    { label: 'Jordan', count: jordan, color: colors.teal },
    { label: 'Four-country regional group', count: regional, color: colors.gold },
    { label: 'Other international', count: international - regional, color: colors.red },
  ];
  const cx = 119, cy = 242, radius = 62;
  let angle = -Math.PI / 2;
  for (const group of groups) {
    const sweep = 2 * Math.PI * group.count / m.total;
    const end = angle + sweep;
    const startX = cx + radius * Math.cos(angle), startY = cy + radius * Math.sin(angle);
    const endX = cx + radius * Math.cos(end), endY = cy + radius * Math.sin(end);
    const arc = `M ${startX} ${startY} A ${radius} ${radius} 0 ${sweep > Math.PI ? 1 : 0} 1 ${endX} ${endY}`;
    r.doc.save().lineWidth(18).path(arc).stroke(group.color).restore();
    angle = end;
  }
  r.text(pct(jordan, m.total), cx - radius, cy - 15, 2 * radius, 21, { bold: true, align: 'center', color: colors.teal });
  r.text('from Jordan', cx - radius, cy + 13, 2 * radius, 9, { align: 'center', color: colors.muted });
  eyebrow(r, 'Reported geography', 225, 175, 210);
  groups.forEach((group, i) => {
    const y = 208 + i * 35;
    r.rule(225, y - 8, 330, colors.line);
    r.rect(225, y + 3, 8, 8, group.color);
    r.text(group.label, 239, y, 160, 10, { bold: true });
    r.text(fmt(group.count), 407, y, 53, 10, { bold: true, align: 'right' });
    r.text(pct(group.count, m.total), 473, y, 82, 10, { align: 'right', color: colors.muted });
  });
  r.text('International attendance by reported origin', left, 331, width, 16, { bold: true });
  chartTable(r, { rows: m.international, y: 363, step: 41, base: international, total: m.total, groupHeading: 'Of international', color: colors.gold, labelHeading: 'Reported origin' });
}

function leadership(r: ReportCanvas, m: AudienceModel2025) {
  const roles = m.vip.flatMap(group => group.roles);
  const executives = byId(roles, 'executives').count;
  const ceos = byId(roles, 'ceos').count;
  r.page('Leadership', 'Distinguished guests', 'The report records company leaders, TED and TEDx teams, and public and diplomatic representatives among the ' + fmt(m.total) + ' attendees.');
  r.photo('distinguishedGuests', left, 163, 188, 282);
  r.text('Front-row guests at the Roman Theatre', left, 453, 200, 8, { color: colors.muted });
  figure(r, fmt(executives), 'Executive-level attendees', 261, 211, 294, colors.teal);
  r.rule(261, 296, 294, colors.line);
  figure(r, fmt(ceos), 'Company CEOs', 261, 326, 294, colors.teal);
  chartTable(r, { rows: roles, y: 495, step: 32, base: m.total, groupHeading: 'Of all attendees', color: colors.teal, labelHeading: 'Reported role' });
}

function partnerships(r: ReportCanvas, m: AudienceModel2025) {
  r.page('Partnerships', 'Conversations with partners');
  const universities = sum(m.universities);
  const students = universities + sum(m.schools);
  const sector = (id: string) => fmt(byId(m.industries, id).count);
  const tech = sector('technology');
  const roles = m.vip.flatMap(group => group.roles);
  const execs = fmt(byId(roles, 'executives').count);
  const age = (id: string) => byId(m.age, id).count;
  const young = fmt(age('age-18-24') + age('age-25-34'));
  const campuses = fmt(sum(m.universities.slice(0, 3)));
  const international = fmt(sum(m.international));
  const rows = [
    ['Banks', fmt(students) + ' students, ' + sector('finance') + ' finance affiliates, ' + execs + ' executive-level attendees', 'Financial education and professional networking.'],
    ['Fintech and payments', young + ' attendees aged 18–34 and ' + tech + ' technology affiliates', 'Opt-in product education and relationships across the payments industry.'],
    ['Technology companies', campuses + ' students in the three largest campus groups and ' + tech + ' technology affiliates', 'Graduate recruitment and conversations about technology careers.'],
    ['Telecommunications', fmt(students) + ' students and ' + young + ' attendees aged 18–34', 'Digital inclusion, connectivity and innovation programmes.'],
    ['Professional services', sector('consulting') + ' consulting affiliates and ' + execs + ' executive-level attendees', 'Careers, professional learning and industry relationships.'],
    ['Travel and aviation', international + ' international attendees and ' + sector('travel') + ' travel-sector affiliates', 'Hospitality and cross-border networking.'],
    ['UN agencies and development partners', fmt(students) + ' students and ' + sector('un-agencies') + ' UN Agency affiliates', 'Youth development, civic participation and community engagement.'],
    ['Premium brands', fmt(byId(roles, 'ceos').count) + ' CEOs, ' + execs + ' executive-level attendees and international guests', 'Executive hospitality and brand engagement.'],
  ];
  const first = 187;
  eyebrow(r, 'Partner', left, 164, 107);
  eyebrow(r, '2025 audience', 157, 164, 189);
  eyebrow(r, 'Possible activity', 364, 164, 185);
  rows.forEach(([kind, evidence, activity], i) => {
    const y = first + i * 58;
    r.rule(left, y - 5, width, colors.line);
    r.text(kind, left, y + 4, 106, 10, { bold: true });
    r.text(evidence, 157, y + 4, 185, 9.7);
    r.text(activity, 364, y + 4, 188, 9.7, { color: colors.muted });
  });
  r.text('These suggestions describe opportunities for discussion. Sponsor interest, eligibility, rights, introductions and measured results require separate confirmation.', left, 672, width, 10, { color: colors.muted });
}

export function drawStatistics(r: ReportCanvas, model: AudienceModel2025): void {
  composition(r, model);
  demographics(r, model);
  universities(r, model);
  schools(r, model);
  industries(r, model);
  technology(r, model);
  otherAffiliations(r, model);
  geographicMap(r, model);
  geography(r, model);
  leadership(r, model);
  partnerships(r, model);
}
