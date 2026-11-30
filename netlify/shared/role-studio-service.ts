import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { HandlerEvent } from '@netlify/functions';
import { getCorsHeaders } from './admin-security';

export const BUCKET = 'role-studio-private';
export const UUID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const MiB = 1024 * 1024;
export const MAX_UPLOAD_BODY = 4 * MiB + 2048;
export const summaryFields = 'id,name,created_at,expires_at,revoked_at,submitted_at,reviewed_at,decision';

export function studioDb() {
  return createClient(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
    process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
export const responses = (event: HandlerEvent) => (statusCode: number, value?: unknown) => ({
  statusCode,
  headers: {
    ...getCorsHeaders(event, 'POST, OPTIONS'),
    'Referrer-Policy': 'no-referrer',
  },
  body: value === undefined ? '' : JSON.stringify(value),
});

export class StudioError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export function checkDb(error: { code?: string } | null) {
  if (!error) return;
  switch (error.code) {
    case 'RS401':
      throw new StudioError(401, 'This invitation is unavailable.');
    case 'RS404':
      throw new StudioError(404, 'Invitation not found.');
    case 'RS409':
      throw new StudioError(409, 'This request conflicts with the current invitation. Refresh its status.');
    case 'RS422':
      throw new StudioError(422, 'Upload the selected media before submitting.');
    case 'RS429':
      throw new StudioError(
        429,
        'The upload limit for this invitation has been reached. Contact the organizer for help.',
      );
    case '22023':
      throw new StudioError(400, 'Invalid request.');
    default:
      throw new StudioError(503, 'The role studio is temporarily unavailable.');
  }
}
export function parseBody(event: HandlerEvent, limit: number): Record<string, unknown> {
  if ((event.body?.length ?? 0) > limit) throw new StudioError(413, 'This request is too large.');
  if (event.isBase64Encoded) throw new StudioError(415, 'Send a JSON request.');
  try {
    const data = JSON.parse(event.body || '');
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    /* Respond with a consistent malformed request error. */
  }
  throw new StudioError(400, 'Invalid request.');
}
export interface Invite {
  id: string;
  name: string;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  decision: string | null;
}
export function summary(row: Invite) {
  const status = row.revoked_at
    ? 'revoked'
    : row.reviewed_at
      ? 'reviewed'
      : row.submitted_at
        ? 'submitted'
        : Date.parse(row.expires_at) <= Date.now()
          ? 'expired'
          : 'invited';
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    decision: row.decision,
    status,
  };
}
export const storagePath = (row: { id: string; invite_id: string; ext: string }) => {
  if (
    !UUID.test(row.id) ||
    !UUID.test(row.invite_id) ||
    !['jpg', 'png', 'mp4', 'webm', 'ogg'].includes(row.ext)
  )
    throw new StudioError(503, 'The selected media is unavailable.');
  return row.invite_id + '/' + row.id + '.' + row.ext;
};

export function decodeShiftHandover(body: Record<string, unknown>) {
  const type = String(body.contentType).split(';')[0].toLowerCase();
  if (typeof body.data !== 'string' || body.data.length > 1400000)
    throw new StudioError(413, 'Record a shorter audio handover.');
  const bytes = Buffer.from(body.data, 'base64');
  if (!bytes.length || bytes.toString('base64') !== body.data) throw new StudioError(400, 'Invalid audio.');
  const ext = type.split('/')[1];
  const valid =
    (type === 'audio/webm' &&
      bytes.subarray(0, 4).toString('hex') === '1a45dfa3' &&
      bytes.subarray(0, 256).includes(Buffer.from('webm'))) ||
    (type === 'audio/mp4' && bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp') ||
    (type === 'audio/ogg' && bytes.toString('ascii', 0, 4) === 'OggS');
  if (!valid) throw new StudioError(415, 'Choose an audio recording.');
  return { type, ext, kind: 'handover' as const, bytes };
}

export function decodeStudioMedia(body: Record<string, unknown>) {
  const kind = body.kind;
  const type =
    typeof body.contentType === 'string' ? body.contentType.split(';')[0].trim().toLowerCase() : '';
  const ext =
    kind === 'photo'
      ? ({ 'image/jpeg': 'jpg', 'image/png': 'png' } as Record<string, string>)[type]
      : kind === 'video'
        ? ({ 'video/mp4': 'mp4', 'video/webm': 'webm' } as Record<string, string>)[type]
        : undefined;
  if (!ext || !['jpg', 'png', 'mp4', 'webm'].includes(ext))
    throw new StudioError(415, 'Unsupported media format.');
  const max = kind === 'photo' ? MiB : 3 * MiB;
  const data = body.data;
  if (typeof data !== 'string' || !data.length || data.length > 4 * Math.ceil(max / 3))
    throw new StudioError(413, 'Check the file size and try again.');
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length > max) throw new StudioError(413, 'This file is too large.');
  if (bytes.toString('base64') !== data) throw new StudioError(400, 'Invalid media encoding.');
  const prefix = bytes.subarray(0, 8).toString('hex');
  const matches =
    ext === 'jpg'
      ? prefix.startsWith('ffd8ff')
      : ext === 'png'
        ? prefix === '89504e470d0a1a0a'
        : ext === 'webm'
          ? prefix.startsWith('1a45dfa3') && bytes.subarray(0, 256).includes(Buffer.from('webm'))
          : bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp';
  if (!matches) throw new StudioError(415, 'File contents do not match the media format.');
  return { kind, type, ext, bytes };
}

// The SQL routine returns only permanently ineligible objects. Remove their bytes through
// the Storage API before removing their bookkeeping, so failed deletions remain retryable.
export async function pruneStudioUploads(db: SupabaseClient) {
  // The database returns at most 50 rows. A full cohort can have 100 selected files.
  for (;;) {
    const { data, error } = await db.rpc('role_studio_discardable');
    checkDb(error);
    if (!data?.length) return;
    const rows = data as { id: string; invite_id: string; ext: string }[];
    const removed = await db.storage.from(BUCKET).remove(rows.map(storagePath));
    if (removed.error) throw new StudioError(503, 'Private media cleanup is temporarily unavailable.');
    const cleared = await db
      .from('role_studio_uploads')
      .delete()
      .in(
        'id',
        rows.map((row) => row.id),
      );
    checkDb(cleared.error);
    if (rows.length < 50) return;
  }
}
