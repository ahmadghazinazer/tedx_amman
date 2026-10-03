import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { PNG } from 'pngjs';

const QR_SIZE = 720;
const RED = { r: 230, g: 43, b: 30, a: 255 };
const INK = { r: 15, g: 15, b: 15, a: 255 };
const WHITE = { r: 255, g: 255, b: 255, a: 255 };

type Color = typeof RED;

const setPixel = (png: PNG, x: number, y: number, color: Color) => {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const index = (png.width * y + x) << 2;
  png.data[index] = color.r;
  png.data[index + 1] = color.g;
  png.data[index + 2] = color.b;
  png.data[index + 3] = color.a;
};

const fillRect = (png: PNG, x: number, y: number, width: number, height: number, color: Color) => {
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) setPixel(png, px, py, color);
  }
};

const fillRoundedRect = (
  png: PNG,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  color: Color,
) => {
  const right = x + width - 1;
  const bottom = y + height - 1;
  for (let py = y; py <= bottom; py += 1) {
    for (let px = x; px <= right; px += 1) {
      const nearestX = Math.max(x + radius, Math.min(px, right - radius));
      const nearestY = Math.max(y + radius, Math.min(py, bottom - radius));
      const dx = px - nearestX;
      const dy = py - nearestY;
      if ((dx * dx) + (dy * dy) <= radius * radius) setPixel(png, px, py, color);
    }
  }
};

const isFinderModule = (row: number, column: number, moduleCount: number) => (
  (row < 7 && column < 7)
  || (row < 7 && column >= moduleCount - 7)
  || (row >= moduleCount - 7 && column < 7)
);

const drawFinder = (png: PNG, x: number, y: number, moduleSize: number) => {
  const outerSize = moduleSize * 7;
  fillRoundedRect(png, x, y, outerSize, outerSize, Math.round(moduleSize * 1.15), INK);
  fillRoundedRect(
    png,
    x + moduleSize,
    y + moduleSize,
    moduleSize * 5,
    moduleSize * 5,
    Math.round(moduleSize * 0.72),
    WHITE,
  );
  fillRoundedRect(
    png,
    x + moduleSize * 2,
    y + moduleSize * 2,
    moduleSize * 3,
    moduleSize * 3,
    Math.round(moduleSize * 0.48),
    RED,
  );
};

let wordmarkCache: PNG | null = null;

const readWordmark = (): PNG => {
  if (wordmarkCache) return wordmarkCache;
  const filename = 'tedxamman-qr-wordmark.png';
  const candidates = [
    path.resolve(process.cwd(), 'netlify', 'functions', 'email-assets', filename),
    path.resolve(__dirname, '..', 'functions', 'email-assets', filename),
    path.resolve('/var/task/netlify/functions/email-assets', filename),
  ];
  const assetPath = candidates.find((candidate) => fs.existsSync(candidate));
  if (!assetPath) throw new Error('TEDxAmman QR wordmark asset is unavailable.');
  wordmarkCache = PNG.sync.read(fs.readFileSync(assetPath));
  return wordmarkCache;
};

const compositePng = (target: PNG, source: PNG, startX: number, startY: number) => {
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const sourceIndex = (source.width * y + x) << 2;
      const alpha = source.data[sourceIndex + 3] / 255;
      if (alpha <= 0) continue;
      const targetX = startX + x;
      const targetY = startY + y;
      if (targetX < 0 || targetY < 0 || targetX >= target.width || targetY >= target.height) continue;
      const targetIndex = (target.width * targetY + targetX) << 2;
      const inverseAlpha = 1 - alpha;
      target.data[targetIndex] = Math.round(source.data[sourceIndex] * alpha + target.data[targetIndex] * inverseAlpha);
      target.data[targetIndex + 1] = Math.round(source.data[sourceIndex + 1] * alpha + target.data[targetIndex + 1] * inverseAlpha);
      target.data[targetIndex + 2] = Math.round(source.data[sourceIndex + 2] * alpha + target.data[targetIndex + 2] * inverseAlpha);
      target.data[targetIndex + 3] = 255;
    }
  }
};

export interface BrandedTicketQr {
  buffer: Buffer;
  base64: string;
  dataUrl: string;
}

/**
 * Creates the single canonical ticket QR used in email, PDF and attachments.
 * The centre badge occupies less than 6% of the symbol and the QR uses H-level
 * error correction plus a four-module quiet zone for dependable gate scanning.
 */
export async function generateBrandedTicketQr(ticketId: string): Promise<BrandedTicketQr> {
  const symbol = QRCode.create(ticketId, { errorCorrectionLevel: 'H' });
  const moduleCount = symbol.modules.size;
  const quietModules = 4;
  const moduleSize = Math.floor(QR_SIZE / (moduleCount + quietModules * 2));
  const symbolSize = moduleSize * moduleCount;
  const origin = Math.floor((QR_SIZE - symbolSize) / 2);
  const png = new PNG({ width: QR_SIZE, height: QR_SIZE, colorType: 6 });
  fillRect(png, 0, 0, QR_SIZE, QR_SIZE, WHITE);

  const moduleInset = Math.max(1, Math.floor(moduleSize * 0.1));
  for (let row = 0; row < moduleCount; row += 1) {
    for (let column = 0; column < moduleCount; column += 1) {
      if (isFinderModule(row, column, moduleCount)) continue;
      if (!symbol.modules.get(row, column)) continue;
      const moduleX = origin + column * moduleSize + moduleInset;
      const moduleY = origin + row * moduleSize + moduleInset;
      const size = moduleSize - moduleInset * 2;
      fillRoundedRect(png, moduleX, moduleY, size, size, Math.max(1, Math.floor(moduleSize * 0.24)), INK);
    }
  }

  drawFinder(png, origin, origin, moduleSize);
  drawFinder(png, origin + (moduleCount - 7) * moduleSize, origin, moduleSize);
  drawFinder(png, origin, origin + (moduleCount - 7) * moduleSize, moduleSize);

  const wordmark = readWordmark();
  const badgeWidth = 326;
  const badgeHeight = 90;
  const badgeX = Math.round((png.width - badgeWidth) / 2);
  const badgeY = Math.round((png.height - badgeHeight) / 2);

  // A quiet, typographic centre badge. Its small footprint and H-level error
  // correction preserve reliable decoding while giving email and PDF one mark.
  fillRoundedRect(png, badgeX - 3, badgeY - 3, badgeWidth + 6, badgeHeight + 6, 20, INK);
  fillRoundedRect(png, badgeX, badgeY, badgeWidth, badgeHeight, 17, WHITE);
  fillRoundedRect(png, badgeX + 15, badgeY + 13, 4, badgeHeight - 26, 2, RED);
  compositePng(
    png,
    wordmark,
    badgeX + Math.round((badgeWidth - wordmark.width) / 2) + 7,
    badgeY + Math.round((badgeHeight - wordmark.height) / 2),
  );

  const buffer = PNG.sync.write(png, { colorType: 6 });
  const base64 = buffer.toString('base64');
  return { buffer, base64, dataUrl: `data:image/png;base64,${base64}` };
}
