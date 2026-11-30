import type {Handler} from '@netlify/functions';
import {createClient} from '@supabase/supabase-js';
import {verifyAdminRequest,AdminAuthorizationError,getCorsHeaders} from '../shared/admin-security';
import {adminId,adminRecord,adminText,AdminInputError,parseAdminBody} from '../shared/admin-input';
import {taskInput} from '../shared/operations-input';
import {canAccessAdminRoute} from '../../src/utils/admin-permissions';
import type {OperationSignal} from '../../src/utils/admin-operations';

export const handler:Handler=async event=>{
 const headers={...getCorsHeaders(event,'GET,POST,OPTIONS'),'Cache-Control':'no-store'};
 const json=(statusCode:number,data:unknown)=>({statusCode,headers,body:JSON.stringify(data)});
 if(event.httpMethod==='OPTIONS')return json(204,{});
 if(!['GET','POST'].includes(event.httpMethod))return json(405,{error:'Method not allowed.'});
 try{
  const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(8000)})}});
  const view=event.queryStringParameters?.view||'snapshot';
  if(!['snapshot','tasks','activity'].includes(view))throw new AdminInputError('Invalid operations view.');
  const actor=await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin','Communications Lead','Ticketing Manager','Content Manager','Read-only Viewer'],{pages:view==='snapshot'?['/admin','/admin/operations']:['/admin/tasks']});
  if(event.httpMethod==='POST'){
   if(actor.role==='Read-only Viewer')return json(403,{error:'Read-only access.'});
   if(view!=='tasks')throw new AdminInputError('Invalid task action.');
   const body=adminRecord(parseAdminBody(event.body,event.isBase64Encoded));
   const {data,error}=await db.rpc('admin_save_task',{p_admin:actor.id,...taskInput(body)});
   if(error)throw error;
   return json(200,{task:data});
  }
  if(view==='activity'){
   const {data,error}=await db.rpc('admin_task_activity',{p_admin:actor.id,p_id:adminId(event.queryStringParameters?.id)});if(error)throw error;return json(200,{activity:data});
  }
  if(view==='tasks'){
   const page=Number(event.queryStringParameters?.page||1);if(!Number.isSafeInteger(page)||page<1||page>10000)throw new AdminInputError('Invalid page.');
   const {data,error}=await db.rpc('admin_task_report',{p_admin:actor.id,p_search:adminText(event.queryStringParameters?.search,'Search',120),p_status:event.queryStringParameters?.status||'active',p_category:event.queryStringParameters?.category||'',p_offset:(page-1)*25,p_mine:event.queryStringParameters?.mine==='true'});if(error)throw error;return json(200,data);
  }
  const {data,error}=await db.rpc('admin_operations_snapshot',{p_admin:actor.id});if(error)throw error;
  if(!Array.isArray(data?.signals))throw new Error('Missing operations snapshot.');
  const canViewUnpaid=canAccessAdminRoute(actor.role,'/admin/unpaid',actor.pageAccess);
  let signals:OperationSignal[]=data.signals.filter((signal:OperationSignal)=>signal.key!=='payments'||canViewUnpaid);
  const unavailableSignals:'payments'[]=[];
  const payments=signals.find(signal=>signal.key==='payments');
  if(payments){
   try {
    const {count,error:countError}=await db.from('admin_unpaid_registrations').select('id',{count:'exact',head:true});
    if(countError||count===null)throw new Error('Unable to count unpaid registrations.');
    payments.count=count;
    payments.title='Unpaid registrations to review';
   } catch {
    signals=signals.filter(signal=>signal.key!=='payments');
    unavailableSignals.push('payments');
   }
  }
  return json(200,{...data,signals,unavailableSignals,runtime:actor.role==='Super Admin'?{emailQueueEnabled:process.env.EMAIL_JOBS_ENABLED==='true',teamRemindersEnabled:process.env.TEAM_REMINDERS_ENABLED==='true',emailEncryptionConfigured:Boolean(process.env.EMAIL_JOB_ENCRYPTION_KEY),calendarConfigured:Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN),environment:process.env.CONTEXT||'local'}:null});
 }catch(error){
  const e=error as {code?:string;message?:string};
  const statusCode=error instanceof AdminAuthorizationError||error instanceof AdminInputError?error.statusCode:e.code==='42501'?403:e.code==='40001'?409:e.code==='P0002'?404:['22023','23514','23502'].includes(e.code||'')?400:503;
  return json(statusCode,{error:statusCode===503?'Operations data is unavailable. Refresh to check the saved state.':error instanceof Error?error.message:e.code==='40001'?'This record changed. Refresh before saving.':statusCode===403?'Access denied.':statusCode===404?'Record not found.':'Invalid task data.'});
 }
};
