export class AdminInputError extends Error { statusCode = 400; }

export function parseAdminBody(body: string | null, isBase64Encoded = false): unknown {
  if (!body || Buffer.byteLength(body) > 128_000) throw new AdminInputError('A valid request body is required.');
  try { return JSON.parse(isBase64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body); }
  catch { throw new AdminInputError('Invalid JSON request body.'); }
}

export function adminRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AdminInputError('A JSON object is required.');
  return value as Record<string, unknown>;
}

export function adminId(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new AdminInputError('A valid record ID is required.');
  return value;
}

export function adminText(value: unknown, label: string, max: number, required = false): string {
  if (value !== undefined && value !== null && typeof value !== 'string') throw new AdminInputError(`${label} must be text.`);
  const text = typeof value === 'string' ? value.trim() : '';
  if ((required && !text) || text.length > max) throw new AdminInputError(`${label} is required and must be at most ${max} characters.`);
  return text;
}
