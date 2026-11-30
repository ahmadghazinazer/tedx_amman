import type {Handler} from '@netlify/functions';
import {createClient} from '@supabase/supabase-js';
import {verifyAdminRequest,AdminAuthorizationError,getCorsHeaders} from '../shared/admin-security';
import {adminId,adminRecord,AdminInputError,parseAdminBody} from '../shared/admin-input';
import {SPONSOR_STAGES,SPONSOR_PRIORITIES} from '../../src/utils/sponsorship';
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(10000)})}});
const dateFields=new Set(['starts_at','ends_at','due_at','last_contact_at','next_followup_at','payment_due_at','occurred_at']);
const urls=new Set(['website','contract_url','meeting_url','proof_url','evidence_url']);
function validate(input:Record<string,unknown>,depth=0){
 if(depth>2)throw new AdminInputError('Invalid request structure.');
 for(const [key,value] of Object.entries(input)){
  if(value===null)continue;
  if(typeof value==='string'){
   if(value.length>(key==='notes'||key==='summary'||key==='agenda'||key==='outcome'?4000:1000))throw new AdminInputError('A field is too long.');
   if(dateFields.has(key)&&(!Number.isFinite(Date.parse(value))||!/^\d{4}-\d\d-\d\dT/.test(value)))throw new AdminInputError('Use a valid date and time.');
   if(urls.has(key)&&value){let url;try{url=new URL(value);}catch{throw new AdminInputError('Use a complete HTTPS link.');}if(url.protocol!=='https:'||url.username||url.password)throw new AdminInputError('Use an HTTPS link without embedded credentials.');}
   if(key==='stage'&&!(SPONSOR_STAGES as readonly string[]).includes(value))throw new AdminInputError('Invalid sponsor stage.');
   if(key==='priority'&&!(SPONSOR_PRIORITIES as readonly string[]).includes(value))throw new AdminInputError('Invalid priority.');
   if((key==='contact_email'||key==='email')&&value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))throw new AdminInputError('Enter a valid sponsor email.');
  }else if(typeof value==='number'){if(!Number.isFinite(value)||value<0||value>9999999999.99)throw new AdminInputError('Use a valid nonnegative number.');}
  else if(Array.isArray(value)){if(key==='channels'){if(!value.length||value.length>2||value.some(x=>!['email','whatsapp'].includes(String(x))))throw new AdminInputError('Select email or WhatsApp.');continue;}if(key==='guests'){if(!value.length||value.length>5)throw new AdminInputError('Add one to five partner contacts.');value.forEach(item=>validate(adminRecord(item),depth+1));continue;}if(key==='items'){if(!value.length||value.length>200)throw new AdminInputError('Select one to 200 imported records.');value.forEach(item=>validate(adminRecord(item),depth+1));continue;}if(key!=='participant_ids'||!value.length||value.length>25)throw new AdminInputError('Select one to 25 meeting invitees.');value.forEach(adminId);}
  else if(typeof value==='object')validate(adminRecord(value),depth+1);
  else if(typeof value!=='boolean')throw new AdminInputError('Invalid field.');
 }
}
export const handler:Handler=async event=>{
 const headers=getCorsHeaders(event,'GET, POST, OPTIONS');if(event.httpMethod==='OPTIONS')return {statusCode:204,headers,body:''};
 try{
  const admin=await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin','Sponsorship Team'],{pages:['/admin/sponsorship']});
  if(event.httpMethod==='GET'){const {data,error}=await db.rpc('sponsor_dashboard',{p_admin:admin.id});if(error)throw error;return {statusCode:200,headers,body:JSON.stringify(data)};}
  if(event.httpMethod!=='POST')return {statusCode:405,headers,body:JSON.stringify({error:'Method not allowed'})};
  const body=adminRecord(parseAdminBody(event.body,event.isBase64Encoded));const action=String(body.action||'');if(!['account','activity','meeting','rsvp','task','budget','funding','preferences','settings','invite','review_import','calendar_sync','calendar_review','calendar_settings','calendar_schedule','calendar_invite_team','calendar_remind_now'].includes(action))throw new AdminInputError('Invalid sponsorship action.');
  const input=adminRecord(body.input);validate(input);
  if(['budget','funding','settings','review_import','calendar_sync','calendar_review','calendar_settings','calendar_invite_team','calendar_remind_now'].includes(action)&&admin.role!=='Super Admin')throw new AdminAuthorizationError('Management approval is required.',403);
  if(action==='invite'){if(admin.role!=='Super Admin')throw new AdminAuthorizationError('Management approval is required.',403);const {inviteSponsorMember}=await import('../shared/sponsor-invitations');return {statusCode:200,headers,body:JSON.stringify(await inviteSponsorMember(db,admin.id,adminId(input.id),adminId(body.requestKey)))};}
  if(action.startsWith('calendar_')){const {data,error}=await db.rpc('sponsor_calendar_action',{p_admin:admin.id,p_request:adminId(body.requestKey),p_action:action,p_data:input});if(error)throw error;return {statusCode:200,headers,body:JSON.stringify(data)};}
  const {data,error}=await db.rpc('sponsor_mutate',{p_admin:admin.id,p_request:adminId(body.requestKey),p_action:action,p_data:input});if(error)throw error;
  return {statusCode:200,headers,body:JSON.stringify(data)};
 }catch(error){const code=(error as {code?:string})?.code,statusCode=error instanceof AdminAuthorizationError||error instanceof AdminInputError?error.statusCode:code==='42501'?403:['40001','23505','23P01','55P03'].includes(code||'')?409:['22023','23514','23502','22P02'].includes(code||'')?400:code==='P0002'?404:code==='55000'?503:code==='54000'?429:500;
  const message=error instanceof AdminAuthorizationError||error instanceof AdminInputError?error.message:code==='55P03'?'A team invitation update is already pending for this meeting. Check its progress before sending another.':code==='23505'?'This sponsor already exists. Search for its existing record.':code==='23P01'?'An invited team member has another meeting at this time. Choose a different time.':code==='40001'?'This record changed. Refresh it before saving.':statusCode===403?'This change requires management approval.':statusCode===400?'Check the required fields, approved amounts and meeting dates.':statusCode===404?'Record not found.':code==='54000'?'The meeting action limit has been reached. Please try later.':code==='55000'?'Calendar data is stale. Refresh the calendar connection before scheduling.':'Unable to complete this sponsorship request.';
  if(statusCode===500)console.error(JSON.stringify({event:'sponsorship_request_failed'}));return {statusCode,headers,body:JSON.stringify({error:message})};
 }
};
