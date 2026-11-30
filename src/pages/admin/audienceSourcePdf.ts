import { audienceSourceNote2025 } from '../../content/audienceModel';

export function drawAudienceSource(doc: PDFKit.PDFDocument, reportPeriod: string, x: number, y: number, width: number, size: number, color: string) {
  const segments = audienceSourceNote2025(reportPeriod);
  doc.fontSize(size).fillColor(color);
  segments.forEach((segment, index) => {
    doc.font(segment.bold ? 'Helvetica-Bold' : 'Helvetica');
    const options = { width, lineGap: size * .22, continued: index < segments.length - 1 };
    if (index === 0) doc.text(segment.text, x, y, options);
    else doc.text(segment.text, options);
  });
  return doc.y;
}
