import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { applyOnboarding, onboardingReport, onboardingRequestFingerprint } from '../shared/team-onboarding';
import { verifyRuntimeSmtp } from '../shared/smtp-runtime';
import { classifySmtpError } from '../shared/email-utils';
import { renderOrganizerRegistrationReminderEmail } from '../shared/organizer-email-templates';
import { onboardingSummary, reminderBlock, onboardingAge, onboardingStage } from '../../src/utils/team-onboarding';
const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const handler: Handler = async event => {
  const headers = { ...getCorsHeaders(event,'GET, POST, OPTIONS'), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const json = (statusCode: number, body: unknown) => ({ statusCode, headers, body: JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (!['GET', 'POST'].includes(event.httpMethod)) return json(405, { error: 'Method not allowed.' });
  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization,db,['Super Admin','Ticketing Manager'], { pages: ['/admin/team-onboarding'] });
    const roundId = event.queryStringParameters?.roundId || undefined;
    if (roundId && !uuid.test(roundId)) return json(400, { error: 'Choose a valid recruitment round.' });
    const candidates = await onboardingReport(db, admin.id, roundId);
    if (event.httpMethod === 'GET') {
      const { data: rounds, error } = await db.from('interview_rounds').select('id,name,status').order('created_at', { ascending: false });
      if (error) throw new Error('Unable to load recruitment rounds.');
      return json(200, { candidates, rounds, summary: onboardingSummary(candidates), queueEnabled: process.env.EMAIL_JOBS_ENABLED === 'true' });
    }
    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    const action = String(body.action || '');
    if(action==='log-export') {
      if(!['CSV','Excel'].includes(String(body.format)) || !Array.isArray(body.candidateIds) || !body.candidateIds.length || body.candidateIds.length>20000)return json(400,{error:'Invalid export selection.'});
      const ids=new Set(body.candidateIds.map(String));if(ids.size!==body.candidateIds.length || candidates.filter(c=>ids.has(c.id)).length!==ids.size)return json(409,{error:'Export selection changed. Refresh first.'});
      const {error}=await db.from('audit_logs').insert({admin_id:admin.id,action:'TEAM_ONBOARDING_EXPORTED',entity_type:'TEAM_ONBOARDING',new_value_json:{count:ids.size,format:body.format,roundId:roundId || null},reason:'Authorized team follow-up export'});
      if(error)return json(503,{error:'Required export audit failed. No export was authorized.'});return json(200,{success:true});
    }
    if (action === 'save-followup') {
      const candidate = candidates.find(c=>c.id===body.candidateId);
      if (!candidate) return json(404,{error:'Approved candidate not found.'});
      const owner=String(body.owner || '').trim(),team=String(body.team || '').trim(),notes=String(body.notes || '').trim();
      const due=String(body.dueDate || '');
      if(owner.length>120 || team.length>120 || notes.length>1000 || (due && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !Number.isFinite(Date.parse(due)) || new Date(due).toISOString().slice(0,10)!==due))) return json(400,{error:'Follow-up details or date are invalid.'});
      const {data,error}=await db.rpc('admin_team_onboarding_followup',{p_admin:admin.id,p_candidate:candidate.id,
        p_previous:body.previousUpdatedAt || null,p_owner:owner,p_team:team,p_due:due || null,p_notes:notes});
      if(error) return json(409,{error:'Follow-up could not be saved. Refresh to check for changes from another administrator.'});
      return json(200,data);
    }
    if (action === 'preview-reminder') {
      const candidate = candidates.find(c => c.id === body.candidateId);
      if (!candidate) return json(404, { error: 'Approved candidate not found.' });
      return json(200, { subject: 'Reminder: Complete Your TEDxAmman Organizer Registration',
        html: renderOrganizerRegistrationReminderEmail({ name: candidate.name, daysElapsed: onboardingAge(candidate) }) });
    }
    if (!['prepare', 'remind'].includes(action)) return json(400, { error: 'Choose an invitation or reminder action.' });
    const requestKey = String(body.requestKey || '');
    if (!uuid.test(requestKey)) return json(400, { error: 'A valid request key is required.' });
    if (!Array.isArray(body.candidateIds) || body.candidateIds.length < 1 || body.candidateIds.length > 100) return json(400, { error: 'Select between 1 and 100 candidates.' });
    const ids = body.candidateIds.map(String);
    if (ids.some(id => !uuid.test(id)) || new Set(ids).size !== ids.length) return json(400, { error: 'Candidate selection is invalid or duplicated.' });
    // A lost HTTP response may be retried after the worker changes eligibility.
    // Return the original receipt before eligibility checks, without queueing again.
    const fingerprint=onboardingRequestFingerprint(action,roundId,true,ids.map(candidateId=>({candidateId,status:'approved',notes:''})));
    const receipt=await db.from('team_onboarding_requests').select('admin_id,fingerprint,result').eq('request_key',requestKey).maybeSingle();
    if(receipt.error) throw new Error('Unable to verify the previous onboarding request. No changes were made.');
    if(receipt.data) {
      if(receipt.data.admin_id!==admin.id || receipt.data.fingerprint!==fingerprint) return json(409,{error:'This request key belongs to a different operation.'});
      return json(200,{...receipt.data.result,replayed:true});
    }
    const chosen = ids.map(id => candidates.find(c => c.id === id));
    if (new Set(chosen.map(c=>c?.email)).size !== chosen.length) return json(400,{error:'Select only one recruitment record per person in a batch.'});
    if (chosen.some(c => !c)) return json(409, { error: 'Selection changed. Refresh the onboarding dashboard.' });
    if (process.env.EMAIL_JOBS_ENABLED !== 'true') return json(503, { error: 'Email queue is disabled. No invitations or reminders were changed.' });
    // Validate all selected rows before starting a batch. SQL and the worker
    // recheck these conditions in case someone submits while this page is open.
    for (const c of chosen) {
      if (!c) continue;
      if (action === 'remind' && reminderBlock(c)) return json(409, { error: `${c.name}: ${reminderBlock(c)}.` });
      if (action === 'prepare' && !['needs_invitation', 'delivery_issue'].includes(onboardingStage(c))) return json(409, { error: `${c.name} does not need a new onboarding invitation. Use Invitations to review access, or Email Delivery to resolve a pending delivery.` });
      if (action === 'prepare' && c.delivery_status === 'REVIEW') return json(409, { error: 'An uncertain delivery needs reconciliation in Email Delivery before resending.' });
    }
    try { await verifyRuntimeSmtp(); } catch (error) { return json(503, { error: `Email is unavailable: ${classifySmtpError(error).humanMessage}` }); }
    const result = await applyOnboarding(db, { adminId: admin.id, roundId, requestKey, action: action as 'prepare' | 'remind', sendEmail: true,
      decisions: chosen.map(c => ({ candidateId: c!.id, name: c!.name, email: c!.email, status: 'approved', notes: '', expectedStatus: 'approved' })) });
    return json(result.emailQueued ? 202 : 200, { success: true, ...result });
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return json(error.statusCode, { error: error.message });
    return json(400, { error: error instanceof Error ? error.message : 'Unable to update onboarding.' });
  }
};
