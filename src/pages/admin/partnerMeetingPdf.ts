import PDFDocument from 'pdfkit/js/pdfkit.standalone.js';
import { PARTNER_PRESENTATION_2025 } from '../../content/partnerPresentation2025';
import { audienceDemoNotice } from '../../content/audienceModel';
import type { PartnerMeetingReport } from './partnerMeetingReport';
import { drawAudienceSource } from './audienceSourcePdf';
import { drawSocialMediaReachPage } from './socialMediaReachPdf';
import type { AudienceModelRow } from '../../content/audienceModel';
import theatrePhoto from '../../assets/moments/2025/theatre-night.webp';
import guestsPhoto from '../../assets/moments/2025/distinguished-guests.webp';

const red = '#c42e23';
const ink = '#201c1e';
const muted = '#655d60';
const line = '#d9d3cd';
const blue = '#246580';
const paper = '#f5f2ee';
const margin = 43;
const whole = new Intl.NumberFormat('en');
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const points = new Intl.NumberFormat('en', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const dimensionName = { affiliation: 'Affiliation', age: 'Age', geography: 'Geography' } as const;

type Doc = PDFKit.PDFDocument;

function text(doc: Doc, value: string, x: number, y: number, width: number, size = 11, bold = false, color = ink,
  options: PDFKit.Mixins.TextOptions = {}) {
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color);
  doc.text(value, x, y, { width, lineGap: 1.5, ...options });
  return doc.y;
}

// Use native browser shaping and fallback fonts for names outside the PDF standard fonts.
function meetingText(doc: Doc, value: string, x: number, y: number, width: number, size: number, bold: boolean) {
  if (/^[\u0020-\u007e\u00a0-\u00ff\u2010-\u2014\u2018\u2019\u201c\u201d]*$/u.test(value)) {
    return text(doc, value, x, y, width, size, bold);
  }
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The browser could not render the report text.');
  const font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
  context.font = font;
  const lines: string[] = [];
  let current = '';
  for (const word of value.split(/\s+/u)) {
    if (current && context.measureText(current + ' ' + word).width > width) {
      lines.push(current);
      current = '';
    }
    if (current) current += ' ';
    for (const char of word) {
      if (current && context.measureText(current + char).width > width) {
        lines.push(current);
        current = '';
      }
      current += char;
    }
  }
  if (current) lines.push(current);
  const lineHeight = size * 1.48;
  const height = Math.max(1, lines.length) * lineHeight;
  const scale = 3;
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  context.scale(scale, scale);
  context.font = font;
  context.fillStyle = ink;
  const firstLetter = value.match(/\p{L}/u)?.[0] || '';
  const rtl = /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(firstLetter);
  context.direction = rtl ? 'rtl' : 'ltr';
  context.textAlign = rtl ? 'right' : 'left';
  lines.forEach((row, index) => context.fillText(row, rtl ? width : 0, size + index * lineHeight));
  doc.markContent('Span', { actual: value });
  doc.image(canvas.toDataURL('image/png'), x, y, { width, height });
  doc.endMarkedContent();
  return y + height;
}

function rule(doc: Doc, x: number, y: number, width: number) {
  doc.moveTo(x, y).lineTo(x + width, y).strokeColor(line).lineWidth(0.7).stroke();
}

function masthead(doc: Doc) {
  const width = doc.page.width - 2 * margin;
  doc.font('Helvetica-Bold').fontSize(19);
  const brandWidth = doc.widthOfString('TEDx');
  doc.fillColor(red).text('TEDx', margin, 32, { lineBreak: false });
  doc.font('Helvetica').fillColor(ink).text('Amman', margin + brandWidth, 32, { lineBreak: false });
  text(doc, '2025  /  PARTNERSHIPS', margin, 38, width, 8.5, true, muted, { align: 'right', characterSpacing: 1 });
  rule(doc, margin, 63, width);
}

function miniBar(doc: Doc, x: number, y: number, width: number, share: number, color: string, height = 6) {
  doc.rect(x, y, width, height).fill('#ddd8d3');
  if (share > 0) doc.rect(x, y, width * Math.min(share, 1), height).fill(color);
}

function total(rows: readonly AudienceModelRow[]) {
  return rows.reduce((sum, row) => sum + row.count, 0);
}

async function archiveImage(url: string) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(1250, image.naturalWidth);
    canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .88);
  } catch {
    return undefined;
  }
}

function rankedChart(doc: Doc, rows: readonly AudienceModelRow[], base: number, x: number, y: number, width: number, color: string) {
  let next = y;
  for (const row of rows) {
    const share = base ? row.count / base : 0;
    const labelEnd = text(doc, row.label, x, next, width * .64, 9.5, false);
    text(doc, whole.format(row.count) + '  /  ' + percent.format(share), x + width * .63, next, width * .37, 9, true, ink, { align: 'right' });
    next = Math.max(labelEnd, next + 13) + 1;
    miniBar(doc, x, next, width, share, color, 4);
    next += 14;
  }
  return next;
}

function communityPortrait(doc: Doc, report: PartnerMeetingReport, photo?: string) {
  const { model } = report;
  const width = doc.page.width - 2 * margin;
  masthead(doc);
  doc.rect(0, 78, doc.page.width, 218).fill(ink);
  if (photo) {
    doc.save().rect(0, 78, doc.page.width, 218).clip();
    doc.image(photo, 0, 78, { cover: [doc.page.width, 218], align: 'center', valign: 'center' });
    doc.rect(0, 78, doc.page.width, 218).fillOpacity(.48).fill('#05060a');
    doc.restore();
  }
  text(doc, 'TEDxAmman 2025', margin, 102, width, 14, true, '#ffffff');
  text(doc, 'Our community', margin, 123, width, 37, true, '#ffffff');
  text(doc, whole.format(model.total), margin, 191, width, 50, true, '#ffffff');
  text(doc, model.reportingBasis === 'demonstration' ? audienceDemoNotice : 'People in the room', margin, 250, width, 15, false, '#ffffff');
  const archive = new URL(PARTNER_PRESENTATION_2025.sources.archive.url, 'https://tedxamman.org');
  archive.hash = 'highlights';
  text(doc, photo ? 'Roman Theatre, Amman  /  2025 archive photography' : 'Roman Theatre, Amman  /  TEDxAmman 2025', margin, 305, width * .67, 8.5, false, muted);
  text(doc, 'Watch the 2025 highlights', margin + width * .68, 305, width * .32, 9, true, blue, { align: 'right', link: archive.href, underline: true });

  const university = total(model.universities);
  const school = total(model.schools);
  const nonStudents = total(model.industries);
  const room = [
    { label: 'University students', count: university, color: red },
    { label: 'Grade 11–12 students', count: school, color: '#be8548' },
    { label: 'Non-students', count: nonStudents, color: blue },
  ];
  text(doc, 'The student community', margin, 342, width, 22, true);
  text(doc, whole.format(university + school) + ' university and school students made up ' + percent.format((university + school) / model.total) + ' of the audience.', margin, 371, width, 12);
  let cursor = margin;
  for (const row of room) {
    const span = width * row.count / model.total;
    doc.rect(cursor, 401, span, 17).fill(row.color);
    cursor += span;
  }
  room.forEach((row, index) => {
    const column = width / room.length;
    const x = margin + index * column;
    text(doc, whole.format(row.count), x, 431, column, 23, true, row.color);
    text(doc, row.label, x, 460, column, 10, true);
    text(doc, percent.format(row.count / model.total) + ' of event', x, 476, column, 9, false, muted);
  });

  rule(doc, margin, 511, width);
  const left = width * .52;
  const right = margin + left + 30;
  const shortWidth = width - left - 30;
  text(doc, 'Age profile', margin, 529, left, 18, true);
  text(doc, 'Share of all attendees', margin, 553, left, 9.5, false, muted);
  rankedChart(doc, model.age, model.total, margin, 581, left, red);
  text(doc, 'Reported gender', right, 529, shortWidth, 18, true);
  text(doc, 'Share of all attendees', right, 553, shortWidth, 9.5, false, muted);
  rankedChart(doc, model.gender, model.total, right, 581, shortWidth, blue);
}

function communitiesInFocus(doc: Doc, report: PartnerMeetingReport, guests?: string) {
  const { model } = report;
  doc.addPage();
  masthead(doc);
  const width = doc.page.width - 2 * margin;
  const half = (width - 26) / 2;
  const right = margin + half + 26;
  text(doc, 'Campuses, sectors and reach', margin, 85, width, 29, true);
  text(doc, 'Where attendees studied and worked, and the places represented in the room.', margin, 129, width, 11, false, muted);
  const universityBase = total(model.universities);
  const nonStudents = total(model.industries);
  const campuses = model.universities.map(row => ({ ...row, label: row.label.match(/\(([A-Z]+)\)$/)?.[1] ?? row.label }));
  text(doc, 'Universities', margin, 170, half, 18, true);
  text(doc, whole.format(universityBase) + ' university students', margin, 195, half, 10, false, muted);
  rankedChart(doc, campuses, universityBase, margin, 219, half, red);
  const named = [...model.industries].filter(row => row.id !== 'other-guests').sort((a, b) => b.count - a.count).slice(0, 3);
  text(doc, 'Largest sectors', right, 170, half, 18, true);
  text(doc, whole.format(nonStudents) + ' non-student attendees', right, 195, half, 10, false, muted);
  const sectors = named.map(row => ({ ...row, label: row.label.replace('Technology & telecommunications', 'Tech & telecom').replace('Consulting & professional services', 'Consulting & advisory') }));
  rankedChart(doc, sectors, nonStudents, right, 219, half, blue);
  text(doc, 'Together these sectors accounted for ' + percent.format(total(named) / nonStudents) + ' of non-students.', right, 329, half, 10.5, false, muted);

  rule(doc, margin, 395, width);
  text(doc, 'Geographic participation', margin, 414, width, 20, true);
  const international = total(model.international);
  const jordan = model.geography.find(row => row.id === 'jordan')?.count ?? 0;
  const geo = [{ label: 'Jordan', count: jordan }, { label: 'International', count: international }];
  rankedChart(doc, geo.map(row => ({ ...row, id: row.label })), model.total, margin, 453, width, blue);
  const mena = model.international.find(row => row.id === 'mena');
  if (mena) text(doc, whole.format(international) + ' international attendees represented ' + model.namedForeignCountries + ' named countries. ' + whole.format(mena.count) + ' were reported together for the UAE, Qatar, Iraq and Saudi Arabia.', margin, 528, width, 10.5, false, muted);

  rule(doc, margin, 585, width);
  const portraitWidth = 116;
  const leadershipWidth = guests ? width - portraitWidth - 24 : width;
  if (guests) doc.image(guests, margin + width - portraitWidth, 603, { fit: [portraitWidth, 174], align: 'center' });
  text(doc, 'Leadership in attendance', margin, 607, leadershipWidth, 20, true);
  const corporate = model.vip.find(group => group.id === 'corporate');
  const statWidth = (leadershipWidth - 26) / 2;
  corporate?.roles.forEach((row, index) => {
    const x = margin + index * (statWidth + 26);
    text(doc, whole.format(row.count), x, 645, statWidth, 26, true, red);
    text(doc, row.label, x, 679, statWidth, 11, true);
  });
}

function audienceBrief(doc: Doc, report: PartnerMeetingReport) {
  const { model, sector, community, benchmarkPercent } = report;
  const width = doc.page.width - margin * 2;
  doc.addPage();
  masthead(doc);
  let y = text(doc, 'Partner audience brief', margin, 86, width, 34, true) + 3;
  y = text(doc, sector.label, margin, y, width, 14, true, red) + 11;
  if (report.partnerName) y = meetingText(doc, report.partnerName, margin, y, width, 16, true) + 8;
  if (report.targetAudience) {
    y = text(doc, 'Priority audience', margin, y, width, 9, true, muted) + 2;
    y = meetingText(doc, report.targetAudience, margin, y, width, 11, false) + 8;
  }
  y += 6;
  const hasBenchmark = benchmarkPercent !== undefined && community.rows.length > 0;
  const panelHeight = hasBenchmark ? 157 : 117;
  doc.rect(margin, y, width, panelHeight).fill(paper);
  doc.rect(margin, y, 3, panelHeight).fill(red);
  const inset = margin + 16;
  const innerWidth = width - 32;
  text(doc, 'Selected 2025 community', inset, y + 12, innerWidth, 11, true);
  text(doc, whole.format(community.count), inset, y + 32, innerWidth * 0.52, 36, true, red);
  text(doc, 'attendees in the selected groups', inset, y + 73, innerWidth * 0.53, 9, false, muted);
  const right = inset + innerWidth * 0.57;
  text(doc, percent.format(community.share), right, y + 36, innerWidth * 0.43, 27, true);
  text(doc, 'of all ' + whole.format(model.total) + ' attendees', right, y + 73, innerWidth * 0.43, 9, false, muted);
  miniBar(doc, inset, y + 95, innerWidth, community.share, red);
  if (hasBenchmark) {
    const difference = points.format((community.share * 100) - benchmarkPercent);
    text(doc, 'Sponsor-reported share  ' + percent.format(benchmarkPercent / 100), inset, y + 111, innerWidth * 0.53, 10, true, blue);
    text(doc, 'Difference  ' + difference + ' percentage points', inset + innerWidth * 0.52, y + 111, innerWidth * 0.48, 10, false, muted, { align: 'right' });
    miniBar(doc, inset, y + 132, innerWidth, benchmarkPercent / 100, blue);
  }
  y += panelHeight + 22;
  y = text(doc, 'A partnership in practice', margin, y, width, 19, true) + 8;
  y = text(doc, sector.audience, margin, y, width, 11) + 14;
  const column = (width - 24) / 2;
  const columnRight = margin + column + 24;
  const activityY = text(doc, 'Proposed offstage activity', margin, y, column, 11, true, red) + 3;
  text(doc, 'What to measure', columnRight, y, column, 11, true, blue);
  const activityEnd = text(doc, sector.activation, margin, activityY, column, 10.5);
  const measurementEnd = text(doc, sector.measurement, columnRight, activityY, column, 10.5);
  y = Math.max(activityEnd, measurementEnd) + 24;
  rule(doc, margin, y, width);
  y = text(doc, 'The 2025 audience', margin, y + 16, width, 19, true) + 9;
  const students = model.universities.concat(model.schools).reduce((sum, row) => sum + row.count, 0);
  const abroad = model.international.reduce((sum, row) => sum + row.count, 0);
  const metrics = [
    { label: 'Total attendance', count: model.total },
    { label: 'School and university students', count: students },
    { label: 'International attendees', count: abroad },
  ];
  metrics.forEach(({ label, count }, index) => {
    const cell = width / metrics.length;
    const x = margin + index * cell;
    text(doc, whole.format(count), x, y, cell - 10, 22, true);
    text(doc, label, x, y + 27, cell - 10, 9, false, muted);
  });
}

function evidence(doc: Doc, report: PartnerMeetingReport) {
  const { model, community, selection } = report;
  const width = doc.page.width - margin * 2;
  const hasGroups = community.rows.length > 0;
  const ordered = [...(hasGroups ? community.rows : model.primary)].sort((a, b) => b.count - a.count);
  function page(continued: boolean) {
    doc.addPage();
    masthead(doc);
    let y = text(doc, continued ? 'Audience detail, continued' : 'Audience detail', margin, 86, width, 30, true) + 7;
    const heading = hasGroups ? dimensionName[selection.dimension] + ' groups selected for the meeting' : 'Full audience by primary group';
    y = text(doc, heading, margin, y, width, 13, true, red) + 4;
    y = text(doc, hasGroups ? 'Percentages use all ' + whole.format(model.total) + ' attendees as the base. Each attendee is counted once within this view.'
      : 'No groups were selected for the meeting. The table shows the primary groups for all ' + whole.format(model.total) + ' attendees.', margin, y, width, 10, false, muted) + 11;
    doc.rect(margin, y, width, 24).fill(ink);
    text(doc, 'Community', margin + 7, y + 7, width * 0.50, 9, true, '#ffffff');
    text(doc, 'Attendees', margin + width * 0.52, y + 7, width * 0.15, 9, true, '#ffffff', { align: 'right' });
    text(doc, 'Share of all attendees', margin + width * 0.69, y + 7, width * 0.29, 9, true, '#ffffff', { align: 'right' });
    return y + 26;
  }
  let y = page(false);
  for (const row of ordered) {
    const labelWidth = width * 0.51;
    doc.font('Helvetica').fontSize(10);
    const rowHeight = Math.max(23, doc.heightOfString(row.label, { width: labelWidth, lineGap: 1.5 }) + 10);
    if (y + rowHeight > doc.page.height - 78) y = page(true);
    const share = model.total > 0 ? row.count / model.total : 0;
    text(doc, row.label, margin + 7, y + 5, labelWidth, 10);
    text(doc, whole.format(row.count), margin + width * 0.52, y + 5, width * 0.15, 10, true, ink, { align: 'right' });
    miniBar(doc, margin + width * 0.71, y + 9, width * 0.13, share, red, 4);
    text(doc, percent.format(share), margin + width * 0.84, y + 5, width * 0.14, 9.5, false, ink, { align: 'right' });
    y += rowHeight;
    rule(doc, margin, y, width);
  }

  if (y + 137 > doc.page.height - 65) {
    doc.addPage();
    masthead(doc);
    y = 72;
  }
  y = text(doc, 'Audience data source', margin, y + 19, width, 16, true) + 7;
  drawAudienceSource(doc, model.reportPeriod, margin, y, width, 9.5, muted);
}

export async function buildPartnerPdf(report: PartnerMeetingReport): Promise<Blob> {
  const [photo, guests] = await Promise.all([archiveImage(theatrePhoto), archiveImage(guestsPhoto)]);
  const doc = new PDFDocument({
    size: 'A4', margin: 0, bufferPages: true,
    info: { Title: 'TEDxAmman 2025 | Partner audience brief', Author: 'TEDxAmman', Subject: report.sector.label },
  });
  return new Promise<Blob>((resolve, reject) => {
    const chunks: ArrayBuffer[] = [];
    doc.on('data', (chunk: Uint8Array) => chunks.push(Uint8Array.from(chunk).buffer));
    doc.on('end', () => resolve(new Blob(chunks, { type: 'application/pdf' })));
    doc.on('error', reject);
    communityPortrait(doc, report, photo);
    communitiesInFocus(doc, report, guests);
    const reachPageIndex = doc.bufferedPageRange().count;
    doc.addPage();
    drawSocialMediaReachPage(doc, photo);
    audienceBrief(doc, report);
    evidence(doc, report);
    const { count } = doc.bufferedPageRange();
    for (let index = 0; index < count; index++) {
      doc.switchToPage(index);
      const width = doc.page.width - margin * 2;
      const footerY = doc.page.height - 47;
      const reachPage = index === reachPageIndex;
      const footerColor = reachPage ? '#e6e1dc' : muted;
      rule(doc, margin, footerY, width);
      text(doc, (index + 1) + '  /  ' + count, margin, footerY + 9, width, 8, true, footerColor, { align: 'right' });
    }
    doc.end();
  });
}
