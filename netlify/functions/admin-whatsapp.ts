import type {Handler} from '@netlify/functions';
import {createClient} from '@supabase/supabase-js';
import {AdminAuthorizationError,getCorsHeaders,verifyAdminRequest} from '../shared/admin-security';
import {parsePublicBody,PublicRequestError} from '../shared/public-request';
import {normalizeWhatsAppPhone} from '../../src/utils/whatsapp-workspace';
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'');
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export const handler:Handler=async event=>{
 const headers=getCorsHeaders(event,'GET, POST, OPTIONS');const json=(statusCode:number,body:unknown)=>({statusCode,headers,body:JSON.stringify(body)});
 if(event.httpMethod==='OPTIONS')return json(204,{});
 try{
  const admin=await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin'],{pages:['/admin/whatsapp']});
  if(event.httpMethod==='GET'){
   const contact=event.queryStringParameters?.contact||null;if(contact&&!uuid.test(contact))return json(400,{error:'Invalid contact.'});
   const {data,error}=await db.rpc('admin_whatsapp_dashboard',{p_admin:admin.id,p_contact:contact});
   if(error)return json(503,{error:'WhatsApp workspace is unavailable. Check its database setup.'});return json(200,data);
  }
  if(event.httpMethod!=='POST')return json(405,{error:'Method not allowed.'});
  const body=parsePublicBody(event);const action=String(body.action||'');
  if(action==='queue'){
   if(!uuid.test(String(body.requestId))||!uuid.test(String(body.contactId))||typeof body.message!=='string'||!body.message.trim()||body.message.length>4000||!['message','reminder','announcement'].includes(String(body.kind)))return json(400,{error:'Choose a recipient and a message of 1–4,000 characters.'});
   if(body.kind==='reminder'&&(!Array.isArray(body.requirements)||body.requirements.some(k=>typeof k!=='string')))return json(400,{error:'Refresh the missing requirements before sending.'});
   const {data,error}=await db.rpc('admin_queue_whatsapp',{p_admin:admin.id,p_request:body.requestId,p_contact:body.contactId,p_body:body.message,p_kind:body.kind,p_requirements:body.kind==='reminder'?body.requirements:null});
   if(error)return json(409,{error:'Message was not queued. Refresh to check changed requirements, a contact hold, a recent reminder, or an existing pending message.'});return json(202,data);
  }
  if(action==='reconcile'){
   if(!uuid.test(String(body.id))||!['SENT','FAILED'].includes(String(body.status))||typeof body.reason!=='string'||body.reason.trim().length<8||body.reason.length>300)return json(400,{error:'Check WhatsApp and explain the confirmed outcome.'});
   const {error}=await db.rpc('admin_reconcile_whatsapp',{p_admin:admin.id,p_id:body.id,p_status:body.status,p_reason:body.reason});if(error)return json(409,{error:'The message could not be reconciled. Refresh and check its current state.'});return json(200,{reconciled:true});
  }
  if(action==='connection'){
   if(!uuid.test(String(body.id))||typeof body.enabled!=='boolean')return json(400,{error:'Invalid connection preference.'});
   const {error}=await db.rpc('admin_whatsapp_connection',{p_admin:admin.id,p_device:body.id,p_enabled:body.enabled});if(error)return json(409,{error:'Connection preference could not be saved.'});return json(200,{enabled:body.enabled});
  }
  if(action==='cancel'){
   if(!uuid.test(String(body.id)))return json(400,{error:'Invalid message.'});const {error}=await db.rpc('admin_cancel_whatsapp',{p_admin:admin.id,p_id:body.id});if(error)return json(409,{error:'Message could not be cancelled; check whether sending has started.'});return json(200,{cancelled:true});
  }
  if(action==='contact'){
   const name=String(body.name||'').trim();const phone=body.phone?normalizeWhatsAppPhone(body.phone):null;
   if(!name||name.length>160||(body.phone&&!phone)||(body.id&&!uuid.test(String(body.id)))||typeof body.optedOut!=='boolean'||typeof body.remindersEnabled!=='boolean'||typeof body.holdReason!=='string'||body.holdReason.length>300)return json(400,{error:'Check the name, international phone number and messaging preferences.'});
   const {data,error}=await db.rpc('admin_whatsapp_contact',{p_admin:admin.id,p_id:body.id||null,p_previous:body.previousUpdatedAt||null,p_name:name,p_phone:phone,p_opted_out:body.optedOut,p_reminders:body.remindersEnabled,p_hold:body.holdReason});
   if(error)return json(409,{error:'Contact could not be saved. Refresh to check concurrent changes or a duplicate phone number.'});return json(200,{contact:data});
  }
  return json(400,{error:'Choose a valid WhatsApp action.'});
 }catch(error){if(error instanceof AdminAuthorizationError||error instanceof PublicRequestError)return json(error.statusCode,{error:error.message});return json(503,{error:'WhatsApp workspace is temporarily unavailable.'});}
};
