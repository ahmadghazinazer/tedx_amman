import { canAccessAdminRoute } from '../../src/utils/admin-permissions';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, verifyAdminRequest, getCorsHeaders } from '../shared/admin-security';
import { parsePublicBody, PublicRequestError } from '../shared/public-request';

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event,'GET, POST, OPTIONS');
  const json = (statusCode: number,body: unknown) => ({ statusCode,headers,body:JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return json(200,{ ok:true });
  if (!['GET','POST'].includes(event.httpMethod)) return json(405,{ error:'Method not allowed' });
  const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization,db,['Super Admin','Communications Lead','Ticketing Manager'], {pages: event.queryStringParameters?.scope==='onboarding' ? ['/admin/team-onboarding'] : event.queryStringParameters?.scope==='team' ? ['/admin/team-communications'] : event.queryStringParameters?.scope==='interviews' ? ['/admin/interview-slots'] : ['/admin/broadcast','/admin/sponsor-outreach','/admin/team-communications','/admin/interview-slots','/admin/team-onboarding']});
    const interviewTypes = ['INTERVIEW_PHASE2_BULK','INTERVIEW_DECISION','INTERVIEW_REMINDER','INTERVIEW_SCHEDULING_REMINDER','TEAM_ONBOARDING','ORGANIZER_ONBOARDING_REMINDER'];
    const onboardingTypes = ['TEAM_ONBOARDING','ORGANIZER_ONBOARDING_REMINDER'];
    const interviewsOnly = admin.role === 'Ticketing Manager' || event.queryStringParameters?.scope === 'interviews';
    if (event.httpMethod === 'GET') {
      let query = db.from('email_delivery_batches').select('id,subject,email_type,created_at,requested_by').order('created_at',{ascending:false}).limit(20);
      if (admin.role !== 'Super Admin') query = query.eq('requested_by',admin.id);
      if (event.queryStringParameters?.scope === 'team') query=query.in('email_type',['TEAM_ANNOUNCEMENT','TEAM_REQUIREMENT_REMINDER','ORGANIZER_ONBOARDING_REMINDER']);
      else if (event.queryStringParameters?.scope === 'onboarding') query = query.in('email_type',onboardingTypes);
      else if (interviewsOnly) query = query.in('email_type',canAccessAdminRoute(admin.role,'/admin/interview-slots',admin.pageAccess) ? interviewTypes : onboardingTypes);
      const { data,error } = await query;
      if (error) throw new Error('Queue storage is unavailable');
      const batches = await Promise.all((data || []).map(async batch => {
        const {data:counts,error:countError} = await db.rpc('email_batch_status',{p_id:batch.id});
        if (countError) throw new Error('Queue counts are unavailable');
        const {data:issues,error:issuesError} = await db.from('email_delivery_jobs').select('id,recipient,status,last_error,attempts').eq('batch_id',batch.id).in('status',['FAILED','REVIEW']).limit(20);
        if (issuesError) throw new Error('Queue issues are unavailable');
        return {...batch,counts,issues};
      }));
      return json(200,{batches,enabled:process.env.EMAIL_JOBS_ENABLED === 'true'});
    }
    const body = parsePublicBody(event);
    if (typeof body.batchId !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.batchId) || !['retry','cancel'].includes(String(body.action))) throw new PublicRequestError('Invalid queue action');
    const batch=await db.from('email_delivery_batches').select('email_type').eq('id',body.batchId).maybeSingle();
    if(batch.error || !batch.data)return json(404,{error:'Email batch not found.'});
    const requiredPages=['TEAM_ANNOUNCEMENT','TEAM_REQUIREMENT_REMINDER'].includes(batch.data.email_type) ? ['/admin/team-communications'] : ['TEAM_ONBOARDING','ORGANIZER_ONBOARDING_REMINDER'].includes(batch.data.email_type) ? ['/admin/team-onboarding','/admin/team-communications'] : interviewTypes.includes(batch.data.email_type) ? ['/admin/interview-slots'] : ['/admin/broadcast','/admin/sponsor-outreach'];
    if(!requiredPages.some(page=>canAccessAdminRoute(admin.role,page,admin.pageAccess)))return json(403,{error:'This email campaign page is not assigned to your account.'});
    const {data,error} = await db.rpc('admin_email_queue_action',{p_batch:body.batchId,p_admin:admin.id,p_action:body.action});
    if (error) {
      if (error.code === 'P0002') return json(404,{error:'Batch not found'});
      if (error.code === '42501') return json(403,{error:'Not authorized to manage email delivery'});
      if (error.code === '22023') throw new PublicRequestError(error.message);
      throw new Error('Unable to update email queue');
    }
    return json(200,data);
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError || error instanceof PublicRequestError ? error.statusCode : 503;
    return json(statusCode,{error:statusCode === 503 ? 'Email queue is unavailable. Verify the migration and configuration.' : (error as Error).message});
  }
};
