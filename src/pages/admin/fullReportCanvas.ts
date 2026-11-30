export const colors = {
  ink: '#202221', muted: '#575B58', red: '#B63124', teal: '#28666A', gold: '#A16B27',
  line: '#D9D5CB', paper: '#FAF8F2', pale: '#EEEAE0', white: '#FFFFFF',
};

interface TextStyle {
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: 'left' | 'center' | 'right';
  spacing?: number;
}

export class ReportCanvas {
  readonly pages: { title: string; destination: string }[] = [];

  constructor(readonly doc: PDFKit.PDFDocument, private readonly photos: Record<string, string>) {}

  text(value: string, x: number, y: number, width: number, size = 11, style: TextStyle = {}) {
    const face = style.italic ? (style.bold ? 'Times-BoldItalic' : 'Times-Italic')
      : (style.bold ? 'Helvetica-Bold' : 'Helvetica');
    this.doc.font(face).fontSize(size).fillColor(style.color ?? colors.ink)
      .text(value, x, y, { width, align: style.align ?? 'left', characterSpacing: style.spacing ?? 0, lineGap: 1.2 });
    return this.doc.y;
  }

  rule(x: number, y: number, w: number, color = colors.line) {
    this.doc.save().strokeColor(color).lineWidth(0.7).moveTo(x, y).lineTo(x + w, y).stroke().restore();
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    this.doc.rect(x, y, w, h).fill(color);
  }

  photo(key: string, x: number, y: number, w: number, h: number, position: 'top' | 'center' | 'bottom' = 'center') {
    const source = this.photos[key];
    if (!source) throw new Error('Conference archive photograph unavailable: ' + key);
    this.doc.save().rect(x, y, w, h).clip()
      .image(source, x, y, { cover: [w, h], align: 'center', valign: position === 'top' ? undefined : position }).restore();
  }

  link(label: string, url: string, x: number, y: number, width: number, size = 10, color = colors.teal) {
    this.doc.font('Helvetica-Bold').fontSize(size).fillColor(color)
      .text(label, x, y, { width, link: url, underline: true, lineGap: 1.2 });
    return this.doc.y;
  }

  brand(x: number, y: number, size: number, dark = false) {
    this.doc.font('Helvetica-Bold').fontSize(size);
    const offset = this.doc.widthOfString('TEDx');
    this.doc.fillColor(dark ? '#FF7561' : colors.red).text('TEDx', x, y, { lineBreak: false });
    this.doc.font('Helvetica').fillColor(dark ? colors.white : colors.ink).text('Amman', x + offset, y, { lineBreak: false });
  }

  addPage(title: string) {
    this.doc.addPage();
    const destination = 'chapter-' + (this.pages.length + 1);
    this.doc.addNamedDestination(destination, 'Fit');
    this.doc.outline.addItem(title);
    this.pages.push({ title, destination });
  }

  page(section: string, title: string, lead?: string) {
    this.addPage(title);
    this.rect(0, 0, this.doc.page.width, this.doc.page.height, colors.paper);
    this.brand(40, 25, 17);
    this.text('2025  /  CONFERENCE & AUDIENCE REPORT', 256, 32, 299, 8, { align: 'right', bold: true, color: colors.muted, spacing: .7 });
    this.rule(40, 53, 515);
    this.text(section.toUpperCase(), 40, 66, 515, 8.5, { bold: true, color: colors.red, spacing: 1.2 });
    this.doc.font('Helvetica-Bold').fontSize(32);
    const size = Math.min(32, 32 * 515 / Math.max(1, this.doc.widthOfString(title)));
    const bottom = this.text(title, 40, 84, 517, size, { bold: true });
    if (lead) this.text(lead, 40, bottom + 3, 515, 11.5, { color: colors.muted });
  }
}
