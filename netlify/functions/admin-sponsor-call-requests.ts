import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { verifyAdminRequest, AdminAuthorizationError, getCorsHeaders } from '../shared/admin-security';
import { PublicRequestError, publicText } from '../shared/public-request';
import {AdminInputError,adminId,adminRecord,adminText,parseAdminBody} from '../shared/admin-input';
import {operationsDate} from '../shared/operations-input';

export const handler: Handler = async event => {
 const headers = {...getCorsHeaders(event,'GET, PATCH, OPTIONS'),'Cache-Control':'no-store'};
 if(event.httpMethod==='OPTIONS')return {statusCode:204,headers,body:''};
 if(!['GET','PATCH'].includes(event.httpMethod))return {statusCode:405,headers,body:JSON.stringify({error:'Method not allowed.'})};
 try {
  const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(8000)})}});
  const admin=await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin','Communications Lead'],{pages:['/admin/sponsor-call-requests']});
  let result;
  if(event.httpMethod==='PATCH') {
   const b=adminRecord(parseAdminBody(event.body,event.isBase64Encoded));
   if(!Number.isSafeInteger(b.version)||Number(b.version)<1||!['new','contacted','scheduled','closed'].includes(String(b.status))||typeof b.convert!=='boolean')throw new AdminInputError('Invalid follow-up.');
   if(b.convert)await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin','Communications Lead'],{pages:['/admin/sponsor-pipeline']});
   result=await db.rpc('admin_update_sponsor_call',{p_admin:admin.id,p_id:adminId(b.id),p_version:b.version,p_status:b.status,p_owner:b.ownerId?adminId(b.ownerId):null,p_due:operationsDate(b.dueDate),p_notes:adminText(b.notes,'Internal notes',4000),p_convert:b.convert});
  } else {
   const page=Number(event.queryStringParameters?.page||1),status=event.queryStringParameters?.status||'all';
   if(!Number.isSafeInteger(page)||page<1||page>10000||!['all','new','contacted','scheduled','closed','overdue'].includes(status))throw new PublicRequestError('Invalid request filter.');
   result=await db.rpc('admin_call_workflow_report',{p_admin:admin.id,p_search:publicText(event.queryStringParameters?.search,'Search',120,false),p_status:status,p_offset:(page-1)*25});
  }
  if(result.error)throw result.error;
  return {statusCode:200,headers,body:JSON.stringify(result.data)};
 } catch(error) {
  const code=(error as {code?:string})?.code;
  const statusCode=error instanceof AdminAuthorizationError||error instanceof PublicRequestError||error instanceof AdminInputError?error.statusCode:code==='40001'?409:code==='42501'?403:code==='P0002'?404:code==='22023'?400:503;
  const message=statusCode===409?'This enquiry changed. Close and refresh before saving.':statusCode===404?'Request not found.':statusCode===503?'Unable to complete the request. Please try again.':error instanceof Error?error.message:'Unable to complete the request.';
  return {statusCode,headers,body:JSON.stringify({error:message})};
 }
};
