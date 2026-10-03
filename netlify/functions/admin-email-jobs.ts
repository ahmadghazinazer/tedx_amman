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
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization,db,['Super Admin','Communications Lead']);
    if (event.httpMethod === 'GET') {
      let query = db.from('email_delivery_batches').select('id,subject,email_type,created_at,requested_by').order('created_at',{ascending:false}).limit(20);
      if (admin.role !== 'Super Admin') query = query.eq('requested_by',admin.id);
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
    const {data:batch,error} = await db.from('email_delivery_batches').select('id,requested_by,payload,created_at').eq('id',body.batchId).single();
    if (error || !batch || (admin.role !== 'Super Admin' && batch.requested_by !== admin.id)) return json(404,{error:'Batch not found'});
    if (body.action === 'retry' && (!batch.payload || Date.parse(batch.created_at) < Date.now()-7*86400_000)) throw new PublicRequestError('This batch has expired. Compose a new message.');
    const {error:auditError} = await db.from('audit_logs').insert({admin_id:admin.id,action:body.action === 'retry' ? 'EMAIL_QUEUE_RETRY' : 'EMAIL_QUEUE_CANCEL',entity_type:'SYSTEM',entity_id:batch.id,reason:'Administrator requested email queue action'});
    if (auditError) throw new Error('Unable to record queue action');
    const update = body.action === 'retry' ? {status:'QUEUED',attempts:0,next_attempt_at:new Date().toISOString(),last_error:null} : {status:'CANCELLED'};
    // REVIEW records deliberately require provider reconciliation, never bulk retry.
    const {error:updateError} = await db.from('email_delivery_jobs').update(update).eq('batch_id',batch.id).eq('status',body.action === 'retry' ? 'FAILED' : 'QUEUED');
    if (updateError) throw new Error('Unable to update queue');
    return json(200,{success:true});
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError || error instanceof PublicRequestError ? error.statusCode : 503;
    return json(statusCode,{error:statusCode === 503 ? 'Email queue is unavailable. Verify the migration and configuration.' : (error as Error).message});
  }
};
