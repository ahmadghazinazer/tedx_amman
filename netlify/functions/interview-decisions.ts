import crypto from 'node:crypto';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { enqueuePersonalizedEmails } from '../shared/email-jobs';
import { buildInterviewAcceptanceEmail, buildInterviewRefusalEmail } from '../shared/interview-decision-emails';
import { verifyRuntimeSmtp } from '../shared/smtp-runtime';
import { classifySmtpError } from '../shared/email-utils';
import { TEAM_MEMBER_CC } from '../shared/email-presentation';

const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',process.env.SUPABASE_SERVICE_ROLE_KEY || '');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

type Decision = 'pending' | 'approved' | 'refused';
type ParsedDecision = { email: string; decision: Decision; notes: string };

const clean = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value).replace(/[\u200B-\u200D\uFEFF\u00A0]/g,' ').trim();
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.text === 'string') return clean(record.text);
    if (Array.isArray(record.richText)) return record.richText.map(part => clean((part as Record<string,unknown>).text)).join(' ').trim();
    if (record.result !== undefined) return clean(record.result);
    if (typeof record.hyperlink === 'string') return clean(record.hyperlink).replace(/^mailto:/i,'').split('?')[0];
  }
  return '';
};

const normalizeDecision = (value: string): Decision | null => {
  const normalized = value.toLowerCase().replace(/[\s_-]+/g,' ').trim();
  if (['approved','approve','accepted','accept','yes','مقبول','قبول'].includes(normalized)) return 'approved';
  if (['refused','refuse','rejected','reject','declined','no','مرفوض','رفض'].includes(normalized)) return 'refused';
  if (['pending','undecided','hold','قيد الانتظار'].includes(normalized)) return 'pending';
  return null;
};

async function parseDecisionFile(base64: string): Promise<ParsedDecision[]> {
  if (!base64 || base64.length > 2_800_000) throw new Error('Upload must be a valid Excel or CSV file smaller than 2 MB.');
  const buffer = Buffer.from(base64,'base64');
  const workbook = new ExcelJS.Workbook();
  try { await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]); }
  catch { await workbook.csv.read(Readable.from(buffer)); }
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2 || sheet.rowCount > 1000 || sheet.columnCount > 100) throw new Error('Use one worksheet with headers and at most 1,000 rows.');
  let header = 0, emailCol = 0, decisionCol = 0, notesCol = 0;
  for (let rowNum=1; rowNum<=Math.min(15,sheet.rowCount); rowNum++) {
    sheet.getRow(rowNum).eachCell((cell,col) => {
      const value = clean(cell.value).toLowerCase().replace(/[\s_-]+/g,' ');
      if (/^(email|email address|e mail|البريد|البريد الالكتروني|البريد الإلكتروني)$/.test(value)) emailCol=col;
      if (/^(decision|result|status|outcome|القرار|النتيجة)$/.test(value)) decisionCol=col;
      if (/^(notes|comments|decision notes|reason|ملاحظات|السبب)$/.test(value)) notesCol=col;
    });
    if (emailCol && decisionCol) { header=rowNum; break; }
  }
  if (!header) throw new Error('The sheet needs Email and Decision columns. Decision values can be Approved, Refused, or Pending.');
  const results: ParsedDecision[] = [];
  const seen = new Set<string>();
  for (let rowNum=header+1; rowNum<=sheet.rowCount; rowNum++) {
    const email = clean(sheet.getRow(rowNum).getCell(emailCol).value).replace(/^mailto:/i,'').split('?')[0].toLowerCase();
    const decision = normalizeDecision(clean(sheet.getRow(rowNum).getCell(decisionCol).value));
    const notes = notesCol ? clean(sheet.getRow(rowNum).getCell(notesCol).value).slice(0,1000) : '';
    if (!email && !decision) continue;
    if (!emailPattern.test(email)) throw new Error(`Row ${rowNum} has an invalid email address.`);
    if (!decision) throw new Error(`Row ${rowNum} has an invalid decision. Use Approved, Refused, or Pending.`);
    if (seen.has(email)) throw new Error(`The email ${email} appears more than once. Keep one final decision per candidate.`);
    seen.add(email); results.push({ email,decision,notes });
  }
  if (!results.length) throw new Error('No decision rows were found.');
  if (results.length > 500) throw new Error('Process at most 500 decisions per upload.');
  return results;
}

function childRequestKey(base: string, label: string) {
  const hex = crypto.createHash('sha256').update(`${base}:${label}`).digest('hex').slice(0,32).split('');
  hex[12]='4'; hex[16]=(['8','9','a','b'][parseInt(hex[16],16)%4]);
  return `${hex.slice(0,8).join('')}-${hex.slice(8,12).join('')}-${hex.slice(12,16).join('')}-${hex.slice(16,20).join('')}-${hex.slice(20).join('')}`;
}

async function listCandidates(roundId?: string) {
  const [roundsResult,candidatesResult,slotsResult] = await Promise.all([
    db.from('interview_rounds').select('id,name,status,starts_at,ends_at,created_at').order('created_at',{ ascending:false }),
    (roundId ? db.from('interview_candidates').select('*').eq('interview_round_id',roundId) : db.from('interview_candidates').select('*')).order('created_at',{ ascending:false }),
    (roundId ? db.from('interview_slots').select('id,interview_round_id,datetime,duration_minutes,label,meet_link,status,booked_by_name,booked_by_email,booked_at').eq('interview_round_id',roundId) : db.from('interview_slots').select('id,interview_round_id,datetime,duration_minutes,label,meet_link,status,booked_by_name,booked_by_email,booked_at')).order('datetime',{ ascending:true }),
  ]);
  if (roundsResult.error || candidatesResult.error || slotsResult.error) throw new Error('Unable to load interview decisions. Apply the phase 20 migration first.');
  const slots = slotsResult.data || [];
  const candidates = (candidatesResult.data || []).map(candidate => {
    const email = String(candidate.email).toLowerCase();
    const matching = slots.filter(slot => slot.interview_round_id === candidate.interview_round_id && String(slot.booked_by_email || '').toLowerCase() === email);
    const booked = matching.find(slot => slot.status === 'booked');
    const cancelled = matching.find(slot => slot.status === 'cancelled');
    const meeting = booked || cancelled || null;
    const meetingStatus = booked ? (new Date(booked.datetime) <= new Date() ? 'completed' : 'upcoming') : cancelled ? 'cancelled' : 'not_scheduled';
    return { ...candidate,meeting_status:meetingStatus,meeting };
  });
  return { rounds:roundsResult.data || [],candidates };
}

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event,'GET, POST, OPTIONS');
  const json = (statusCode: number, body: unknown) => ({ statusCode,headers,body:JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return json(200,{ ok:true });
  if (!['GET','POST'].includes(event.httpMethod)) return json(405,{ error:'Method not allowed' });
  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization,db,['Super Admin','Ticketing Manager']);
    if (event.httpMethod === 'GET') {
      const roundId = event.queryStringParameters?.roundId;
      if (roundId && !uuid.test(roundId)) return json(400,{ error:'Invalid interview round.' });
      return json(200,await listCandidates(roundId));
    }
    const body = JSON.parse(event.body || '{}') as Record<string,unknown>;
    const action = String(body.action || '');
    if (action === 'create-round') {
      const name = String(body.name || '').trim();
      if (name.length < 2 || name.length > 120) return json(400,{ error:'Use a round name between 2 and 120 characters.' });
      const { data,error } = await db.from('interview_rounds').insert({ name,created_by_admin_id:admin.id }).select('id,name,status,created_at').single();
      if (error) return json(error.code === '23505' ? 409 : 400,{ error:error.code === '23505' ? 'An interview round with this name already exists.' : 'Unable to create the interview round.' });
      await db.from('audit_logs').insert({ admin_id:admin.id,action:'INTERVIEW_ROUND_CREATED',entity_type:'INTERVIEW_ROUND',new_value_json:{ id:data.id,name:data.name },reason:`Interview round created by ${admin.username}` });
      return json(201,{ round:data });
    }

    let rawDecisions: Array<{ candidateId?: string; email?: string; status: Decision; notes?: string }> = [];
    const roundId = String(body.roundId || '');
    if (!uuid.test(roundId)) return json(400,{ error:'Select an interview round.' });
    if (action === 'import') {
      rawDecisions = (await parseDecisionFile(String(body.fileBase64 || ''))).map(item => ({ email:item.email,status:item.decision,notes:item.notes }));
    } else if (action === 'decide') {
      if (!Array.isArray(body.decisions) || body.decisions.length < 1 || body.decisions.length > 500) return json(400,{ error:'Provide between 1 and 500 decisions.' });
      rawDecisions = body.decisions.map(value => {
        const item = value as Record<string,unknown>;
        return { candidateId:String(item.candidateId || ''),email:String(item.email || '').trim().toLowerCase(),status:String(item.status || '').toLowerCase() as Decision,notes:String(item.notes || '').trim().slice(0,1000) };
      });
    } else return json(400,{ error:'Invalid action.' });

    const { data: roundCandidates,error:lookupError } = await db.from('interview_candidates').select('id,name,email,decision_status').eq('interview_round_id',roundId);
    if (lookupError) throw lookupError;
    const byId = new Map((roundCandidates || []).map(c => [c.id,c]));
    const byEmail = new Map((roundCandidates || []).map(c => [c.email,c]));
    const resolved = rawDecisions.map(item => {
      if (!['pending','approved','refused'].includes(item.status)) throw new Error('Each decision must be Pending, Approved, or Refused.');
      const candidate = (item.candidateId && byId.get(item.candidateId)) || (item.email && byEmail.get(item.email));
      if (!candidate) throw new Error(`No candidate in this round matches ${item.email || item.candidateId || 'the supplied row'}.`);
      return { candidateId:candidate.id,name:candidate.name,email:candidate.email,status:item.status,notes:item.notes || '' };
    });
    if (new Set(resolved.map(item => item.candidateId)).size !== resolved.length) return json(400,{ error:'Each candidate can appear only once per update.' });

    const sendEmail = body.sendEmail !== false;
    const emailable = resolved.filter(item => item.status !== 'pending');
    const requestKey = String(body.requestKey || '');
    if (sendEmail && emailable.length) {
      if (process.env.EMAIL_JOBS_ENABLED !== 'true') return json(503,{ error:'Queued email delivery is not enabled. No decisions were changed.' });
      if (!uuid.test(requestKey)) return json(400,{ error:'A valid request key is required to queue decision emails safely. No decisions were changed.' });
      try { await verifyRuntimeSmtp(); } catch (error) { return json(503,{ error:`Email delivery is unavailable, so no decisions were changed: ${classifySmtpError(error).humanMessage}` }); }
    }

    const { error:applyError } = await db.rpc('apply_interview_decisions',{ p_admin:admin.id,p_decisions:resolved.map(({ candidateId,status,notes }) => ({ candidateId,status,notes })) });
    if (applyError) throw new Error('Unable to save the decisions atomically. Verify the phase 20 migration.');

    let batch: { batchId:string; count:number; replayed:boolean } | null = null;
    if (sendEmail && emailable.length) {
      batch = await enqueuePersonalizedEmails(db,{
          requestKey:childRequestKey(requestKey,'decisions'),adminId:admin.id,emailType:'INTERVIEW_DECISION',subject:'TEDxAmman Team Application Decisions',
          items:emailable.map(item => ({
            recipient:item.email,
            payload:{
              subject:item.status === 'approved' ? `Welcome to the TEDxAmman Team, ${item.name.split(/\s+/)[0] || 'Team Member'}` : 'Your TEDxAmman Team Application Update',
              html:item.status === 'approved' ? buildInterviewAcceptanceEmail(item.name) : buildInterviewRefusalEmail(item.name),
              audience:'INTERVIEW_DECISION',
              cc:item.status === 'approved' ? [...TEAM_MEMBER_CC] : undefined,
            },
            context:{ kind:'INTERVIEW_DECISION',candidateId:item.candidateId,decisionStatus:item.status },
          })),
        });
    }
    await db.from('audit_logs').insert({ admin_id:admin.id,action:'INTERVIEW_DECISIONS_UPDATED',entity_type:'INTERVIEW_CANDIDATE',new_value_json:{ roundId,total:resolved.length,approved:resolved.filter(i=>i.status==='approved').length,refused:resolved.filter(i=>i.status==='refused').length,pending:resolved.filter(i=>i.status==='pending').length,emailQueued:batch?.count || 0 },reason:`Interview decisions updated by ${admin.username}` });
    return json(sendEmail && emailable.length ? 202 : 200,{ success:true,updated:resolved.length,emailQueued:batch?.count || 0,batch });
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return json(error.statusCode,{ error:error.message });
    console.error('Interview decisions failed:',error instanceof Error ? error.message : 'Unknown error');
    return json(400,{ error:error instanceof Error ? error.message : 'Unable to manage interview decisions.' });
  }
};
