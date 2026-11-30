import PDFDocument from 'pdfkit/js/pdfkit.standalone.js';
import { audienceDemoNotice, type AudienceModel2025 } from '../../content/audienceModel';
import { PARTNER_PRESENTATION_2025 } from '../../content/partnerPresentation2025';
import { colors, ReportCanvas } from './fullReportCanvas';
import { drawAudienceSource } from './audienceSourcePdf';
import { drawProgramme } from './fullReportProgramme';
import { drawStatistics } from './fullReportStatistics';
import { drawSocialMediaReachPage } from './socialMediaReachPdf';
import { SOCIAL_MEDIA_REACH_2025 } from '../../content/socialMediaReach2025';
import theatreNight from '../../assets/moments/2025/theatre-night.webp';
import theatreDay from '../../assets/moments/2025/theatre-day.webp';
import smiles from '../../assets/moments/2025/audience-smiles.webp';
import regionalWorkshop from '../../assets/moments/2025/regional-workshop-jordan.webp';
import distinguishedGuests from '../../assets/moments/2025/distinguished-guests.webp';
import setting from '../../../assets/drone_shot-cajc_mji.jpg?optimized';
import mainStage from '../../../assets/stage_speaker-cxovhv26.jpg?optimized';
import ideaSearch from '../../../assets/Global speakers pics/Nelly.jpg?optimized';
import autostrad from '../../assets/moments/2025/autostrad-vocals.webp';
import violin from '../../assets/moments/2025/violin-close.webp';
import gala from '../../assets/gallery/30.jpg?optimized';
import square from '../../assets/moments/2025/partner-square.webp';
import worldMap from '../../assets/partner-geography-2025.webp';
import closingPhoto from '../../assets/moments/2025/audience-energy.webp';

const archivePhotos = {
  cover: theatreNight, 'theatre-day': theatreDay, 'audience-smiles': smiles,
  regionalWorkshop, distinguishedGuests,
  setting, mainStage, ideaSearch, autostrad, violin, gala, square, 'world-map': worldMap, closingPhoto,
};
const { archiveUrl, reportTitle } = PARTNER_PRESENTATION_2025;
const count = new Intl.NumberFormat('en');
const percent = new Intl.NumberFormat('en', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function loadArchivePhotos() {
  const photos: Record<string, string> = {};
  // Decode one photograph at a time to keep the mobile browser's image memory bounded.
  for (const [key, url] of Object.entries(archivePhotos)) {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1550 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the conference photographs.');
    context.fillStyle = key === 'world-map' ? '#17191A' : colors.white;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    photos[key] = canvas.toDataURL('image/jpeg', .86);
    canvas.width = canvas.height = 1;
  }
  return photos;
}

function cover(r: ReportCanvas, model: AudienceModel2025) {
  const { width, height } = r.doc.page;
  r.rect(0, 0, width, height, colors.ink);
  r.brand(40, 22, 26, true);
  r.text('2025  /  AMMAN, JORDAN', 302, 33, 253, 9, { align: 'right', bold: true, color: '#ECE9E3', spacing: 1 });
  r.photo('cover', 0, 66, width, 336);
  r.rect(40, 423, 28, 3, '#FA7864');
  r.text('ROMAN THEATRE     /     OCTOBER 4, 2025', 40, 439, 515, 9, { color: '#F6AA98', bold: true, spacing: 1.1 });
  r.text('Conference &', 38, 465, 520, 52, { bold: true, color: colors.white });
  r.text('audience report', 38, 516, 520, 52, { bold: true, color: colors.white });
  r.text(PARTNER_PRESENTATION_2025.theme, 40, 596, 515, 28, { italic: true, color: '#F4C4AB' });
  if (model.reportingBasis === 'demonstration') r.text(audienceDemoNotice, 40, 629, 515, 10, { bold: true, color: '#F6AA98' });
  r.rule(40, 657, 515, '#676860');
  const students = [...model.universities, ...model.schools].reduce((total, group) => total + group.count, 0);
  const abroad = model.international.reduce((total, group) => total + group.count, 0);
  const figures = [
    [count.format(model.total), 'attendees'], [count.format(students), 'students'], [count.format(abroad), 'from outside Jordan'],
  ];
  figures.forEach(([value, label], i) => {
    const x = 40 + 175 * i;
    r.text(value, x, 680, 162, 31, { bold: true, color: colors.white });
    r.text(label, x, 722, 162, 11, { color: '#E0DED6' });
  });
  r.link('TEDxAmman 2025 archive  ·  tedxamman.org/legacy', archiveUrl, 40, 754, 515, 11, '#F4C4AB');
}

function summary(r: ReportCanvas, model: AudienceModel2025, programmeStart: number, statsStart: number, sourceIndex: number) {
  r.doc.switchToPage(1);
  const students = [...model.universities, ...model.schools].reduce((total, row) => total + row.count, 0);
  const nonStudents = model.industries.reduce((total, row) => total + row.count, 0);
  const techAndFinance = model.industries.filter(row => row.id === 'technology' || row.id === 'finance')
    .reduce((total, row) => total + row.count, 0);
  r.rect(40, 162, 515, 130, colors.ink);
  r.text(percent.format(students / model.total), 56, 180, 215, 30, { bold: true, color: '#FFB09C' });
  r.text('of all attendees were university or Grade 11–12 students.', 56, 227, 207, 12, { color: colors.white });
  r.text(percent.format(techAndFinance / nonStudents), 302, 180, 224, 30, { bold: true, color: '#BCE3DA' });
  r.text('of non-students were affiliated with technology, telecom or finance.', 302, 227, 226, 12, { color: colors.white });
  r.text('Inside this report', 40, 329, 515, 23, { bold: true });
  const columns = [
    { x: 40, label: 'The conference', indices: Array.from({ length: statsStart - programmeStart }, (_, i) => programmeStart + i) },
    { x: 308, label: 'The audience', indices: Array.from({ length: sourceIndex - statsStart }, (_, i) => statsStart + i) },
  ];
  for (const { x, label, indices } of columns) {
    r.text(label.toUpperCase(), x, 381, 247, 8.8, { bold: true, color: colors.red, spacing: 1 });
    indices.forEach((index, i) => {
      const y = 405 + i * 29;
      const page = r.pages[index];
      r.rule(x, y - 7, 247);
      r.text(String(index + 1).padStart(2, '0'), x, y, 24, 10, { bold: true, color: colors.teal });
      r.text(page.title, x + 28, y, 219, 10, { bold: true });
      r.doc.goTo(x, y - 6, 247, 28, page.destination);
    });
  }
  const y = 405 + columns[0].indices.length * 29 + 19;
  r.text('Audience data source', 40, y, 245, 11, { bold: true, color: colors.teal });
  r.text('Page ' + (sourceIndex + 1), 40, y + 18, 245, 10, { color: colors.muted });
  r.doc.goTo(40, y - 2, 245, 38, r.pages[sourceIndex].destination);
  const photoTop = y + 45;
  const photoHeight = Math.min(86, 707 - photoTop);
  r.photo('theatre-day', 40, photoTop, 247, photoHeight);
  r.text('Daylight at the Roman Theatre, October 4.', 40, photoTop + photoHeight + 5, 247, 8, { italic: true, color: colors.muted });
  r.rule(40, 727, 515);
  r.link('Watch the 2025 highlight film', archiveUrl + '#highlights', 40, 744, 245, 11);
  r.link('Browse the conference photographs', archiveUrl + '#moments', 308, 744, 247, 11);
}

function audienceSource(r: ReportCanvas, model: AudienceModel2025) {
  r.page('2025 audience statistics', 'Audience data source');
  drawAudienceSource(r.doc, model.reportPeriod, 40, 153, 510, 15, colors.ink);
  r.link('Base map · Natural Earth', 'https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/', 40, 292, 510, 9);
  r.photo('closingPhoto', 40, 331, 515, 425);
}

export async function buildFullConferenceReport(model: AudienceModel2025): Promise<Blob> {
  const photos = await loadArchivePhotos();
  const credit = model.reportingBasis === 'demonstration' ? audienceDemoNotice : 'TEDxAmman 2025 audience statistics · Prepared by ' + model.preparedBy + ' · Last updated ' + model.reportPeriod;
  const doc = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: false, bufferPages: true, lang: 'en', displayTitle: true,
    info: { Title: reportTitle, Author: 'TEDxAmman', Subject: credit },
  });
  return new Promise<Blob>((resolve, reject) => {
    const chunks: ArrayBuffer[] = [];
    doc.on('data', (chunk: Uint8Array) => chunks.push(Uint8Array.from(chunk).buffer));
    doc.on('end', () => resolve(new Blob(chunks, { type: 'application/pdf' })));
    doc.on('error', reject);
    const r = new ReportCanvas(doc, photos);
    r.addPage('Conference & audience report');
    cover(r, model);
    r.page('Overview', 'The audience at a glance', 'Who attended, how the programme brought them together, and which communities a partner could reach.');
    const programmeStart = r.pages.length;
    drawProgramme(r);
    const socialIndex = r.pages.length;
    r.addPage(SOCIAL_MEDIA_REACH_2025.title);
    drawSocialMediaReachPage(doc, photos.cover);
    const statsStart = r.pages.length;
    drawStatistics(r, model);
    const sourceIndex = r.pages.length;
    audienceSource(r, model);
    summary(r, model, programmeStart, statsStart, sourceIndex);
    r.pages.forEach((_, i) => {
      doc.switchToPage(i);
      const dark = i === 0 || i === socialIndex;
      r.rule(40, 781, 515, dark ? '#676860' : colors.line);
      r.text(String(i + 1).padStart(2, '0') + ' / ' + r.pages.length, 455, 798, 100, 8, { align: 'right', bold: true, color: dark ? colors.white : colors.ink });
    });
    doc.end();
  });
}
