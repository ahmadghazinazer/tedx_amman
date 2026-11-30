import releaseManifest from '../../content/role-studio/v2/mimi-release.json';
import type { Handler } from '@netlify/functions';
import { parseStudioAnswers, STUDIO_ROLES, STUDIO_STATIONS, STUDIO_TASKS } from '../../src/lib/role-studio';
import {
  checkDb,
  decodeStudioMedia,
  hash,
  MAX_UPLOAD_BODY,
  parseBody,
  responses,
  StudioError,
  studioDb,
  summary,
  summaryFields,
  UUID,
} from '../shared/role-studio-service';

import {
  advanceV2,
  assertV2Upload,
  newV2State,
  openV2,
  type V2State,
} from '../shared/role-studio-v2-service';

import { websiteShift, storeStudioFile, type ShiftInvite } from '../shared/role-studio-shift-service';

export const handler: Handler = async (event) => {
  const reply = responses(event);
  if (releaseManifest.packId === 'demo-fixture' && process.env.CONTEXT === 'production') {
    return reply(503, { error: 'Role Studio is unavailable on this deployment.' });
  }

  if (event.httpMethod === 'OPTIONS') return reply(204);
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed.' });
  try {
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(
      event.headers.authorization || event.headers.Authorization || '',
    )?.[1];
    if (!token) throw new StudioError(401, 'This invitation is unavailable.');
    const db = studioDb();
    const digest = hash(token);
    const { data: invite, error } = await db
      .from('role_studio_invites')
      .select(summaryFields + ',studio_version,v2_state,shift_state,shift_prompt_team')
      .eq('token_hash', digest)
      .maybeSingle<ShiftInvite & { studio_version: number; v2_state: V2State | null }>();
    checkDb(error);
    if (!invite || invite.revoked_at || Date.parse(invite.expires_at) <= Date.now())
      throw new StudioError(401, 'This invitation is unavailable.');
    const body = parseBody(event, MAX_UPLOAD_BODY);
    if (invite.studio_version === 3) {
      if (body.action !== 'upload' && (event.body?.length ?? 0) > 16384)
        throw new StudioError(413, 'This shift response is too large.');
      return reply(200, await websiteShift(db, digest, invite, body));
    }
    if (invite.studio_version === 2) {
      let state: V2State = invite.v2_state ?? newV2State();
      if (body.action === 'upload') {
        assertV2Upload(state, body);
      } else {
        let row = invite;
        if (body.action === 'open') {
          const opened = await db.rpc('role_studio_v2_open', { p_hash: digest }).single<typeof invite>();
          checkDb(opened.error);
          row = opened.data!;
        } else if (body.action === 'save-v2' || body.action === 'submit-v2') {
          if ((event.body?.length ?? 0) > 96000) throw new StudioError(413, 'This draft is too large.');
          let counts: Record<string, number> = {};
          if (body.action === 'save-v2' && body.stage === 3) {
            const result = await db.rpc('role_studio_v2_route_counts');
            checkDb(result.error);
            counts = Object.fromEntries(
              result.data.map((r: { team_id: string; total: number }) => [r.team_id, r.total]),
            );
          }
          const next = advanceV2(invite.id, state, body, counts);
          const saved = await db
            .rpc('role_studio_v2_write', {
              p_hash: digest,
              p_revision: body.revision,
              p_state: next,
              p_submit: body.action === 'submit-v2',
            })
            .single<typeof invite>();
          checkDb(saved.error);
          row = saved.data!;
        } else {
          throw new StudioError(400, 'Unknown exercise action.');
        }
        state = row.v2_state ?? newV2State();
        const { name, status, expiresAt } = summary(row);
        return reply(200, {
          name,
          status,
          expiresAt,
          ok: true,
          ...(row.submitted_at ? { version: 2, locale: state.draft.locale } : openV2(row.id, state)),
        });
      }
    }
    if (body.action === 'open') {
      const { name, status, expiresAt } = summary(invite);
      return reply(200, {
        name,
        status,
        expiresAt,
        ...(status === 'invited'
          ? { stations: STUDIO_STATIONS, tasks: STUDIO_TASKS, roles: STUDIO_ROLES }
          : {}),
      });
    }
    if (body.action === 'upload') {
      if (invite.submitted_at) throw new StudioError(409, 'This exercise was already submitted.');
      const { kind, type, ext, bytes } = decodeStudioMedia(body);
      const { data: row, error: stageError } = await db
        .rpc(invite.studio_version === 2 ? 'role_studio_v2_stage_media' : 'role_studio_stage', {
          p_hash: digest,
          p_kind: kind,
          p_ext: ext,
          p_digest: hash(bytes),
          ...(invite.studio_version === 2
            ? { p_prompt_team: kind === 'video' ? body.promptTeam : null }
            : {}),
        })
        .single<{ id: string; invite_id: string; ext: string }>();
      checkDb(stageError);
      await storeStudioFile(db, row!, type, bytes);
      return reply(200, { ok: true, mediaId: row!.id });
    }
    if (body.action === 'submit') {
      const answers = parseStudioAnswers(body.answers);
      const media = body.media as Record<string, unknown> | null;
      const validSelection = (v: unknown) => v === null || (typeof v === 'string' && UUID.test(v));
      if (!answers || !media || !validSelection(media.photo) || !validSelection(media.video))
        throw new StudioError(400, 'Check your answers and selected media.');
      const result = await db.rpc('role_studio_submit', {
        p_hash: digest,
        p_answers: answers,
        p_photo: media.photo,
        p_video: media.video,
      });
      checkDb(result.error);
      return reply(200, { ok: true });
    }
    return reply(400, { error: 'Unknown exercise action.' });
  } catch (err) {
    return err instanceof StudioError
      ? reply(err.status, { error: err.message })
      : reply(503, { error: 'The role studio is temporarily unavailable.' });
  }
};
