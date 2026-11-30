import { Buffer } from 'node:buffer';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ShiftAct } from '../../src/lib/role-studio-shift';
import {
  actPilot,
  newTeamShift,
  pilotVariants,
  pilotView,
  type PilotMedia,
  type PilotState,
} from './role-studio-shift-pilot';
import {
  BUCKET,
  checkDb,
  decodeShiftHandover,
  decodeStudioMedia,
  hash,
  storagePath,
  StudioError,
  UUID,
  type Invite,
} from './role-studio-service';
import { withStudioVoice } from './role-studio-voice-delivery';

export type ShiftInvite = Invite & { shift_state: PilotState | null; shift_prompt_team?: string | null };
type Upload = {
  id: string;
  invite_id: string;
  kind: PilotMedia['kind'];
  ext: string;
  prompt_team_id: string | null;
};

export function savedShift(row: ShiftInvite) {
  const variant = parseInt(row.id.slice(0, 8), 16) % pilotVariants.length;
  return row.shift_state ?? newTeamShift(row.id, row.name, variant, row.expires_at);
}

export async function storeStudioFile(
  db: SupabaseClient,
  row: { id: string; invite_id: string; ext: string },
  type: string,
  bytes: Buffer,
) {
  const bucket = db.storage.from(BUCKET),
    path = storagePath(row);
  const written = await bucket.upload(path, bytes, { contentType: type, cacheControl: '0', upsert: false });
  if (written.error) {
    // A retry can reuse the existing object; its key belongs to the same invitation and digest.
    const exists = await bucket.exists(path);
    if (exists.error || !exists.data) throw new StudioError(503, 'Upload interrupted. Please try again.');
  }
}

export async function websiteShift(
  db: SupabaseClient,
  digest: string,
  invite: ShiftInvite,
  body: Record<string, unknown>,
) {
  const state = savedShift(invite);
  if (body.action === 'open' || body.action === 'shift-open') {
    const opened = await db.rpc('role_studio_shift_open', { p_hash: digest }).single<ShiftInvite>();
    checkDb(opened.error);
    return withStudioVoice(db, pilotView(savedShift(opened.data!)), invite.expires_at);
  }
  const current = pilotView(state);
  if (body.action === 'shift-photo') {
    if (!invite.submitted_at || !state.media?.photo) throw new StudioError(404, 'No saved badge.');
    const selected = await db
      .from('role_studio_uploads')
      .select('id,invite_id,ext')
      .eq('id', state.media.photo)
      .eq('invite_id', invite.id)
      .eq('kind', 'photo')
      .maybeSingle();
    checkDb(selected.error);
    if (!selected.data) throw new StudioError(404, 'Badge unavailable.');
    const object = await db.storage.from(BUCKET).download(storagePath(selected.data));
    if (object.error || !object.data) throw new StudioError(404, 'Badge unavailable.');
    const type = selected.data.ext === 'jpg' ? 'image/jpeg' : 'image/png';
    return {
      src: 'data:' + type + ';base64,' + Buffer.from(await object.data.arrayBuffer()).toString('base64'),
    };
  }
  if (body.action === 'upload') {
    if (
      invite.submitted_at ||
      (body.kind === 'handover'
        ? current.moment.id !== 'core.handover'
        : current.moment.id !== 'camera.pass' ||
          body.cameraConsent !== true ||
          (body.kind === 'video' && body.promptTeam !== current.promptTeam))
    ) {
      throw new StudioError(409, 'Media is unavailable at this moment.');
    }
    const { bytes, kind, type, ext } =
      body.kind === 'handover' ? decodeShiftHandover(body) : decodeStudioMedia(body);
    const staged = await db
      .rpc('role_studio_shift_stage', {
        p_hash: digest,
        p_revision: state.revision,
        p_kind: kind,
        p_ext: ext,
        p_digest: hash(bytes),
        p_team: kind === 'video' ? current.promptTeam : null,
      })
      .single<Upload>();
    checkDb(staged.error);
    await storeStudioFile(db, staged.data!, type, bytes);
    return { ok: true, mediaId: staged.data!.id };
  }
  if (body.action !== 'shift-act') throw new StudioError(400, 'Unknown shift action.');
  if (
    typeof body.revision !== 'number' ||
    !Number.isSafeInteger(body.revision) ||
    typeof body.moment !== 'string' ||
    typeof body.move !== 'string'
  )
    throw new StudioError(400, 'Invalid shift action.');

  const media = new Map<string, PilotMedia>();
  if (
    ['camera.pass', 'lights.replay'].includes(body.moment) ||
    (body.moment === 'core.handover' && body.move === 'voice')
  ) {
    const result = await db
      .from('role_studio_uploads')
      .select('id,kind,prompt_team_id')
      .eq('invite_id', invite.id);
    checkDb(result.error);
    for (const item of result.data || [])
      media.set(item.id, { kind: item.kind, team: item.prompt_team_id ?? undefined, src: '' });
  }
  const next = actPilot(state, body as unknown as ShiftAct, media);
  const view = pilotView(next, false);
  const saved = await db
    .rpc('role_studio_shift_write', {
      p_hash: digest,
      p_revision: body.revision,
      p_state: next,
      p_next: view.moment.id,
      p_team: view.promptTeam ?? invite.shift_prompt_team ?? null,
      p_done: view.status === 'submitted',
    })
    .single<ShiftInvite>();
  checkDb(saved.error);
  return withStudioVoice(db, pilotView(savedShift(saved.data!), false), invite.expires_at);
}

export function canDownloadStudioMedia(kind: unknown): kind is PilotMedia['kind'] {
  return kind === 'photo' || kind === 'video' || kind === 'handover';
}

type MediaRow = {
  id: string;
  submitted_at: string | null;
  placement_confirmed_at: string | null;
  studio_version: number;
  photo_id: string | null;
  video_id: string | null;
  handover_id: string | null;
};
export async function signedStudioMedia(db: SupabaseClient, row: MediaRow, download?: PilotMedia['kind']) {
  const media: Record<PilotMedia['kind'], string | null> = { photo: null, video: null, handover: null };
  const deadline =
    row.studio_version >= 2 && row.placement_confirmed_at
      ? Date.parse(row.placement_confirmed_at) + 90 * 86400000
      : Infinity;
  const seconds = Math.min(300, Math.floor((deadline - Date.now()) / 1000));
  if (!row.submitted_at || seconds <= 0) return media;
  const kinds = download ? [download] : (['photo', 'video', 'handover'] as const);
  const selected = kinds
    .map((kind) => row[`${kind}_id`])
    .filter((id): id is string => typeof id === 'string' && UUID.test(id));
  if (!selected.length) return media;
  const files = await db
    .from('role_studio_uploads')
    .select('id,invite_id,kind,ext')
    .eq('invite_id', row.id)
    .in('id', selected);
  checkDb(files.error);
  if (files.data?.length !== selected.length)
    throw new StudioError(503, 'Private media is temporarily unavailable.');
  await Promise.all(
    files.data.map(async (file) => {
      const kind = file.kind;
      if (!canDownloadStudioMedia(kind) || row[`${kind}_id`] !== file.id)
        throw new StudioError(503, 'Private media is temporarily unavailable.');
      const opts = download ? { download: `role-studio-${row.id}-${kind}.${file.ext}` } : undefined;
      const signed = await db.storage.from(BUCKET).createSignedUrl(storagePath(file), seconds, opts);
      if (signed.error || !signed.data?.signedUrl)
        throw new StudioError(503, 'Private media is temporarily unavailable.');
      media[kind] = signed.data.signedUrl;
    }),
  );
  return media;
}
