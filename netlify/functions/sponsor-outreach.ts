import type {Handler} from '@netlify/functions';
import {createClient} from '@supabase/supabase-js';
import {AdminAuthorizationError,getCorsHeaders,verifyAdminRequest} from '../shared/admin-security';
import {AdminInputError,adminRecord,parseAdminBody} from '../shared/admin-input';
import {PublicRequestError} from '../shared/public-request';
import {partnerRpc,partnershipDraft,queuePartnershipEmail,PartnerInputError} from '../shared/partnership-email';
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false}});
export const handler:Handler=async event=>{
 const headers={...getCorsHeaders(event,'GET, POST, OPTIONS'),'Cache-Control':'no-store'};
 if(event.httpMethod==='OPTIONS')return {statusCode:204,headers,body:''};
 try{
  const actor=await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin','Sponsorship Team','Communications Lead'],{pages:['/admin/sponsorship','/admin/sponsor-outreach']});
  let data;
  if(event.httpMethod==='GET')data=await partnerRpc(db,'partner_communication_report',{p_admin:actor.id});
  else if(event.httpMethod==='POST'){
   const b=adminRecord(parseAdminBody(event.body,event.isBase64Encoded));
   if(b.action==='preview'){const d=await partnershipDraft(db,actor.id,b);data={subject:d.subject,html:d.html,guests:d.guests,proposal:d.proposal};}
   else if(b.action==='send'){
    if(process.env.EMAIL_JOBS_ENABLED!=='true')throw new PartnerInputError('Email sending is disabled in this environment.',503);
    data=await queuePartnershipEmail(db,actor.id,b);
   }else throw new AdminInputError('Choose preview or send.');
  }else return {statusCode:405,headers,body:JSON.stringify({error:'Method not allowed'})};
  return {statusCode:200,headers,body:JSON.stringify(data)};
 }catch(error){const code=(error as {code?:string})?.code;const statusCode=error instanceof AdminAuthorizationError||error instanceof AdminInputError||error instanceof PublicRequestError?error.statusCode:code==='42501'?403:code==='23505'||code==='40001'?409:code==='54000'?429:code==='22023'?400:503;
  const message=error instanceof AdminAuthorizationError||error instanceof AdminInputError||error instanceof PublicRequestError?error.message:statusCode===409?'A message is already recorded for these recipients, or the partner/meeting changed. Check sending history before trying again.':statusCode===403?'Partnerships access is required.':statusCode===400?'Review the partner, recipients and meeting details.':statusCode===429?'The daily partnership email limit has been reached.':'Partnership email is temporarily unavailable. Your draft is preserved.';
  return {statusCode,headers,body:JSON.stringify({error:message})};
 }
};
