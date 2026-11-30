import releaseManifest from '../../content/role-studio/v2/mimi-release.json';
import { createHmac, randomUUID } from 'node:crypto';
import type { Handler } from '@netlify/functions';
import { parseStudioAnswers, describeStudioAnswers, scoreStudioAnswers } from '../../src/lib/role-studio';
import { v2Review, newV2State } from '../shared/role-studio-v2-service';
import { AdminAuthorizationError, verifyAdminRequest } from '../shared/admin-security';
import { readAllPages } from '../shared/paginated-read';
import {
  checkDb,
  hash,
  parseBody,
  responses,
  StudioError,
  studioDb,
  summary,
  summaryFields,
  UUID,
} from '../shared/role-studio-service';

import {
  canDownloadStudioMedia,
  savedShift,
  signedStudioMedia,
  type ShiftInvite,
} from '../shared/role-studio-shift-service';
import { pilotReview } from '../shared/role-studio-shift-pilot';
import { v2Teams } from '../shared/role-studio-v2-bank';
import type { V2State } from '../shared/role-studio-v2-service';

type AdminRow = ShiftInvite & {
  studio_version: number;
  shift_opened_at: string | null;
  v2_opened_at: string | null;
  v2_state: V2State | null;
  shift_progress?: number | string | null;
  notes: string;
  answers: unknown;
  photo_id: string | null;
  video_id: string | null;
  handover_id: string | null;
  placement_confirmed_at: string | null;
};
const listFields =
  summaryFields + ',studio_version,shift_opened_at,v2_opened_at,shift_progress:shift_state->>revision';
function adminSummary(row: AdminRow) {
  return {
    ...summary(row),
    version: row.studio_version,
    openedAt: row.shift_opened_at ?? row.v2_opened_at ?? null,
    progress: Number(row.shift_progress ?? row.shift_state?.revision ?? 0),
  };
}
function availableTeams(avoided: readonly string[] = []) {
  return v2Teams
    .filter((team) => team.active && !avoided.includes(team.id))
    .map((team) => ({ id: team.id, label: team.name_en }));
}
function adminResult(row: AdminRow, shift?: ReturnType<typeof pilotReview>[number]) {
  const base = { version: row.studio_version, invite: adminSummary(row), notes: row.notes };
  if (row.studio_version === 3) {
    shift ??= pilotReview([savedShift(row)])[0];
    return {
      ...base,
      shift,
      responseRows: shift.answers.map((answer) => ({
        label: answer.title,
        value: [answer.response, answer.consequence].filter(Boolean).join(' · '),
      })),
      suggestions: (shift.teamRoute?.suggestions ?? []).map((suggestion) => ({
        role: suggestion.team,
        label: suggestion.label.en,
        evidence: suggestion.decisionEvidence.map((item) => item.consequence),
      })),
      roleOptions: availableTeams(shift.teamRoute?.avoided),
    };
  }
  if (row.studio_version === 2) return { ...base, ...v2Review(row.id, row.v2_state ?? newV2State()) };
  const answers = parseStudioAnswers(row.answers);
  if (row.submitted_at && !answers) throw new StudioError(503, 'This response could not be opened.');
  return {
    ...base,
    answers,
    responseRows: answers ? describeStudioAnswers(answers) : [],
    suggestions: answers ? scoreStudioAnswers(answers) : [],
  };
}

export const handler: Handler = async (event) => {
  const reply = responses(event);
  if (releaseManifest.packId === 'demo-fixture' && process.env.CONTEXT === 'production') {
    return reply(503, { error: 'Role Studio is unavailable on this deployment.' });
  }

  if (event.httpMethod === 'OPTIONS') return reply(204);
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed.' });
  try {
    const db = studioDb();
    const admin = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      db,
      ['Super Admin'],
      { pages: ['/admin/organizer-registrations'] },
    );
    const body = parseBody(event, 16384);
    if (body.action === 'list') {
      const query = db
        .from('role_studio_invites')
        .select(listFields)
        .order('created_at', { ascending: false })
        .order('id');
      const { data, error } = await readAllPages((from, to) => query.range(from, to));
      checkDb(error);
      return reply(200, { invites: (data || []).map((r) => adminSummary(r as unknown as AdminRow)) });
    }
    if (body.action === 'export') {
      const query = db
        .from('role_studio_invites')
        .select(
          summaryFields + ',studio_version,shift_state,v2_state,shift_opened_at,v2_opened_at,notes,answers',
        )
        .not('submitted_at', 'is', null)
        .order('id');
      const result = await readAllPages((from, to) => query.range(from, to), 100);
      checkDb(result.error);
      const rows = (result.data ?? []) as unknown as AdminRow[];
      const shifted = rows.filter((r) => r.studio_version === 3);
      const reports = pilotReview(shifted.map(savedShift));
      const byId = new Map(shifted.map((r, i) => [r.id, reports[i]]));
      const audit = await db.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'ROLE_STUDIO_RESULTS_EXPORTED',
        entity_type: 'ROLE_STUDIO',
        entity_id: 'cohort',
      });
      checkDb(audit.error);
      return reply(200, { results: rows.map((row) => adminResult(row, byId.get(row.id))) });
    }
    if (body.action === 'create') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const days = body.expiresInDays ?? 7;
      const key = body.requestKey ?? randomUUID();
      const version = body.version ?? 1;
      if (version !== 1 && version !== 2 && version !== 3)
        throw new StudioError(400, 'Unknown exercise version.');
      if (
        !name ||
        name.length > 100 ||
        typeof days !== 'number' ||
        !Number.isInteger(days) ||
        days < 1 ||
        days > 30 ||
        typeof key !== 'string' ||
        !UUID.test(key)
      )
        throw new StudioError(400, 'Enter a name and an expiry between 1 and 30 days.');
      // Use a domain-separated, server-keyed token so the same admin can retry an
      // interrupted creation without storing or logging a recoverable invitation.
      const token = createHmac('sha256', process.env.JWT_SECRET!)
        .update(`role-studio-invite:v${version}/` + admin.id + '/' + key)
        .digest('base64url');
      const result = await db
        .rpc(
          version === 3
            ? 'role_studio_shift_create'
            : version === 2
              ? 'role_studio_v2_create'
              : 'role_studio_create',
          {
            p_hash: hash(token),
            p_name: name,
            p_days: days,
            p_admin: admin.id,
          },
        )
        .single<{ id: string; expires_at: string }>();
      checkDb(result.error);
      return reply(201, { id: result.data!.id, token, expiresAt: result.data!.expires_at });
    }
    if (
      !['detail', 'review', 'revoke', 'media-download'].includes(String(body.action)) ||
      typeof body.id !== 'string' ||
      !UUID.test(body.id)
    )
      throw new StudioError(400, 'Invalid invitation request.');
    let decision: string | null = null;
    let notes = '';
    if (body.action === 'review') {
      decision = typeof body.decision === 'string' ? body.decision.trim() : '';
      notes = typeof body.notes === 'string' ? body.notes.trim() : '';
      if (
        body.previousReviewedAt != null &&
        (typeof body.previousReviewedAt !== 'string' || !Number.isFinite(Date.parse(body.previousReviewedAt)))
      )
        throw new StudioError(400, 'Reload the submission before saving your review.');
      if (!decision || decision.length > 120 || typeof body.notes !== 'string' || notes.length > 2000)
        throw new StudioError(
          400,
          'Enter a placement of up to 120 characters and notes of up to 2,000 characters.',
        );
      const eligibility = await db
        .from('role_studio_invites')
        .select('studio_version,avoided:shift_state->teamRoute->avoided')
        .eq('id', body.id)
        .maybeSingle<{ studio_version: number; avoided: string[] | null }>();
      checkDb(eligibility.error);
      if (
        eligibility.data?.studio_version === 3 &&
        !availableTeams(eligibility.data.avoided ?? []).some((team) => team.label === decision)
      )
        throw new StudioError(400, 'Choose a team from this organizer’s available placements.');
    }
    const result = await db.rpc('role_studio_manage', {
      p_action: body.action === 'media-download' ? 'detail' : body.action,
      p_id: body.id,
      p_admin: admin.id,
      p_decision: decision,
      p_notes: notes,
      p_previous_reviewed: body.previousReviewedAt ?? null,
    });
    checkDb(result.error);
    const row = result.data as AdminRow;
    if (body.action === 'media-download') {
      if (!canDownloadStudioMedia(body.kind)) throw new StudioError(400, 'Choose an available media file.');
      const media = await signedStudioMedia(db, row, body.kind);
      const url = media[body.kind];
      if (!url) throw new StudioError(404, 'This media is unavailable.');
      return reply(200, { url });
    }
    if (body.action !== 'detail') return reply(200, { ok: true });
    return reply(200, { ...adminResult(row), media: await signedStudioMedia(db, row) });
  } catch (err) {
    if (err instanceof AdminAuthorizationError) return reply(err.statusCode, { error: err.message });
    return err instanceof StudioError
      ? reply(err.status, { error: err.message })
      : reply(503, { error: 'The role studio is temporarily unavailable.' });
  }
};
