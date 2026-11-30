import crypto from 'crypto';
import QRCode from 'qrcode';

const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Decodes a standard Base32 string into a Buffer.
 */
export function base32Decode(base32: string): Buffer {
  const cleaned = base32.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = '';
  for (let i = 0; i < cleaned.length; i++) {
    const val = B32_ALPHABET.indexOf(cleaned[i]);
    if (val === -1) throw new Error(`Invalid base32 character: ${cleaned[i]}`);
    bits += val.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.substring(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

/**
 * Encodes a Buffer into a standard Base32 string.
 */
export function base32Encode(buffer: Buffer): string {
  let bits = '';
  for (let i = 0; i < buffer.length; i++) {
    bits += buffer[i].toString(2).padStart(8, '0');
  }
  let base32 = '';
  for (let i = 0; i < bits.length; i += 5) {
    const chunk = bits.substring(i, i + 5);
    if (chunk.length < 5) {
      base32 += B32_ALPHABET[parseInt(chunk.padEnd(5, '0'), 2)];
    } else {
      base32 += B32_ALPHABET[parseInt(chunk, 2)];
    }
  }
  return base32;
}

/**
 * Generates a cryptographically secure random Base32 secret for TOTP (20 bytes / 160-bit key).
 */
export function generateTotpSecret(bytes: number = 20): string {
  return base32Encode(crypto.randomBytes(bytes));
}

/**
 * Builds standard RFC 6238 Key URI for Authenticator Apps (Google Authenticator, Authy, etc.).
 */
export function generateTotpUri(username: string, secret: string, issuer: string = 'TEDxAmman'): string {
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedUser = encodeURIComponent(username);
  return `otpauth://totp/${encodedIssuer}:${encodedUser}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
}

/**
 * Calculates current 6-digit TOTP code according to RFC 6238.
 */
export function generateTotpCode(secretBase32: string, timeOffsetSeconds: number = 0): string {
  const epoch = Math.floor(Date.now() / 1000) + timeOffsetSeconds;
  return totpAtStep(secretBase32, Math.floor(epoch / 30));
}

function totpAtStep(secretBase32: string, timeStep: number): string {
  const key = base32Decode(secretBase32);

  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(timeStep));

  const hmac = crypto.createHmac('sha1', key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return (code % 1000000).toString().padStart(6, '0');
}

/**
 * Verifies user-submitted 6-digit code against secret with +/- window tolerance.
 * Default is one adjacent 30-second step in either direction. TOTP uses UTC, so
 * time-zone differences do not require a wider window. Callers may use a wider
 * window only to diagnose clock drift, never to authenticate a session.
 */
export function matchedTotpStep(secretBase32: string, inputCode: string, windowSteps = 1): number | null {
  const cleanCode = String(inputCode || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) return null;
  const currentStep = Math.floor(Date.now() / 30000);

  for (let w = -windowSteps; w <= windowSteps; w++) {
    const calculated = totpAtStep(secretBase32, currentStep + w);
    if (crypto.timingSafeEqual(Buffer.from(calculated), Buffer.from(cleanCode))) return currentStep + w;
  }
  return null;
}

export function verifyTotpCode(secretBase32: string, inputCode: string, windowSteps = 1): boolean {
  return matchedTotpStep(secretBase32, inputCode, windowSteps) !== null;
}

/**
 * Generates an array of human-readable one-time emergency backup recovery codes (e.g. "8A3F-9K2L").
 */
export function generateBackupCodes(count: number = 8): string[] {
  const codes: string[] = [];
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (let i = 0; i < count; i++) {
    let part1 = '';
    let part2 = '';
    for (let j = 0; j < 4; j++) {
      part1 += chars[crypto.randomInt(0, chars.length)];
      part2 += chars[crypto.randomInt(0, chars.length)];
    }
    codes.push(`${part1}-${part2}`);
  }
  return codes;
}

/**
 * Generates a QR Code Data URL (PNG) from an otpauth URI for instant scanning.
 */
export async function generateQrCodeDataUrl(otpauthUri: string): Promise<string> {
  return QRCode.toDataURL(otpauthUri, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 280,
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });
}
