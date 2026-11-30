import { SOCIAL_MEDIA_REACH_2025 as reach } from '../../content/socialMediaReach2025';
import { colors, ReportCanvas } from './fullReportCanvas';

export function drawSocialMediaReachPage(doc: PDFKit.PDFDocument, photo?: string) {
  const r = new ReportCanvas(doc, photo ? { theatre: photo } : {});
  const { width, height } = doc.page;
  const left = 40;
  const contentWidth = width - 2 * left;
  const accent = '#FF5748';
  const secondary = '#F0E8E4';
  r.rect(0, 0, width, height, '#1B1718');
  if (photo) {
    r.photo('theatre', 0, 0, width, height);
    doc.save().fillOpacity(.83).rect(0, 0, width, height).fill('#100E10').restore();
  }
  r.brand(left, 25, 17, true);
  r.text('2025  /  AMMAN, JORDAN', 308, 32, 247, 8, { bold: true, align: 'right', color: secondary, spacing: .7 });
  r.rule(left, 53, contentWidth, '#786B6A');
  r.text(reach.title, left - 2, 76, contentWidth, 41, { bold: true, color: colors.white });

  const gap = 12;
  const channelWidth = (contentWidth - gap * (reach.channels.length - 1)) / reach.channels.length;
  reach.channels.forEach(({ value, label }, i) => {
    const x = left + i * (channelWidth + gap);
    r.text(value, x, 151, channelWidth, 30, { bold: true, color: colors.white });
    r.text(label, x, 196, channelWidth, 10.8, { color: colors.white });
  });
  r.text(reach.scopeNote, left, 250, contentWidth, 10.4, { italic: true, color: secondary });

  r.rule(left, 280, contentWidth, '#786B6A');
  r.rect(left, 301, 3, 44, accent);
  r.text(reach.interactions.value, left + 13, 301, 99, 34, { bold: true, color: colors.white });
  r.text(reach.interactions.label, left + 117, 306, 315, 14, { bold: true, color: colors.white });
  r.rule(left, 361, contentWidth, '#786B6A');

  const columnGap = 22;
  const columnWidth = (contentWidth - columnGap) / 2;
  reach.columns.forEach((items, col) => {
    const x = left + col * (columnWidth + columnGap);
    items.forEach(({ title, body }, row) => {
      const y = 386 + row * 88;
      r.text('x', x, y - 2, 13, 15, { bold: true, color: accent });
      doc.font('Helvetica-Bold').fontSize(11.3).fillColor(colors.white)
        .text(title + ' ', x + 16, y, { width: columnWidth - 16, continued: true, lineGap: 2.1 })
        .font('Helvetica').text(body);
    });
  });
}
