import type {Handler} from '@netlify/functions';
import {createClient} from '@supabase/supabase-js';
import {Buffer} from 'node:buffer';
import {createHash} from 'node:crypto';
import {publicSpeaker} from '../shared/public-speakers';
import {AdminAuthorizationError,getCorsHeaders,verifyAdminRequest} from '../shared/admin-security';
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const text=(value:unknown,max:number)=>String(value??'').trim().slice(0,max);
class InputError extends Error{constructor(message:string,public status=400){super(message);}}
function details(body:Record<string,unknown>){
 const limits:Record<string,number>={name:160,title:300,badge:80,description:8000,image_url:1200,talk_title:300,talk_description:5000,talk_language:30,talk_topic:100,video_url:500,website:500};
 const fields:Record<string,unknown>={};
 for(const [key,max]of Object.entries(limits))if(body[key]!==undefined)fields[key]=text(body[key],max);
 for(const key of ['edition_year','display_order'])if(body[key]!==undefined){const n=Number(body[key]);if(!Number.isInteger(n)||n<(key==='edition_year'?2025:0)||n>(key==='edition_year'?2100:9999))throw new InputError('Check the edition and display order.');fields[key]=n;}
 if(body.is_revealed!==undefined){if(typeof body.is_revealed!=='boolean')throw new InputError('Invalid reveal setting.');fields.is_revealed=body.is_revealed;}
 if(body.status!==undefined){if(!['active','hidden','archived'].includes(String(body.status)))throw new InputError('Invalid speaker status.');fields.status=body.status;}
 if(body.talk_tags!==undefined){if(!Array.isArray(body.talk_tags)||body.talk_tags.length>30)throw new InputError('Use at most 30 talk tags.');fields.talk_tags=body.talk_tags.map(t=>text(t,50)).filter(Boolean);}
 for(const key of ['website','video_url'])if(fields[key]){let u;try{u=new URL(String(fields[key]));}catch{throw new InputError('Use complete HTTPS links.');}if(u.protocol!=='https:'||u.username||u.password)throw new InputError('Use HTTPS links without credentials.');}
 return fields;
}
export const handler:Handler=async event=>{
 const headers=getCorsHeaders(event);const reply=(statusCode:number,body:unknown)=>({statusCode,headers,body:JSON.stringify(body)});
 if(event.httpMethod==='OPTIONS')return {statusCode:204,headers,body:''};
 try{
  const auth=event.headers.authorization||event.headers.Authorization;
  if(event.httpMethod==='GET'){
   let isAdmin=false;let curator=false;
   if(auth)try{const a=await verifyAdminRequest(auth,db,['Super Admin','Content Manager','Read-only Viewer','Curation Team'],{pages:['/admin/speakers']});isAdmin=true;curator=a.role==='Curation Team';}catch{isAdmin=false;}
   const year=curator?2027:Number(event.queryStringParameters?.year||2027);
   if(!Number.isInteger(year)||year<2025||year>2100)throw new InputError('Invalid edition.');
   const columns='id,name,title,badge,description,edition_year,image_url,is_revealed,display_order,status,talk_title,talk_description,talk_language,talk_topic,talk_tags,video_url,website';
   let query=db.from('speakers').select(isAdmin?'*':columns).eq('edition_year',year).order('display_order').order('created_at');if(!isAdmin)query=query.eq('status','active');
   const {data,error}=await query.overrideTypes<Record<string,unknown>[],{merge:false}>();if(error)throw error;
   return reply(200,{speakers:isAdmin?data:(data||[]).map(publicSpeaker),isAdmin});
  }
  if(!['POST','PUT','DELETE'].includes(event.httpMethod))return reply(405,{error:'Method not allowed.'});
  const admin=await verifyAdminRequest(auth,db,['Super Admin','Content Manager','Curation Team'],{pages:['/admin/speakers']});
  let body:Record<string,unknown>;try{body=JSON.parse(event.body||'{}');}catch{throw new InputError('Invalid speaker request.');}if(!body||typeof body!=='object'||Array.isArray(body))throw new InputError('Invalid speaker request.');
  if(!uuid.test(String(body.requestKey||'')))throw new InputError('Refresh the speaker editor before saving.');
  const create=event.httpMethod==='POST',id=create?null:String(body.id||'');if(!create&&!uuid.test(id!))throw new InputError('Invalid speaker ID.');
  const action=create?'create':event.httpMethod==='DELETE'?'delete':body.action==='toggle_reveal'?'toggle_reveal':body.action==='set_status'?'set_status':'update';
  if(admin.role==='Curation Team'&&action==='delete')throw new InputError('Use hidden or archived to preserve speaker history.',403);
  if(!create&&(!body.expectedUpdatedAt||!Number.isFinite(Date.parse(String(body.expectedUpdatedAt)))))throw new InputError('Refresh this speaker before saving.');
  const fields=action==='delete'?{}:action==='toggle_reveal'?{is_revealed:body.is_revealed}:action==='set_status'?{status:body.status}:details(body);
  if(action==='toggle_reveal'&&typeof body.is_revealed!=='boolean')throw new InputError('Invalid reveal setting.');
  if(action==='set_status'&&!['active','hidden','archived'].includes(String(body.status)))throw new InputError('Invalid speaker status.');
  if(body.imageBase64&&['create','update'].includes(action)){
   const match=String(body.imageBase64).match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);if(!match||match[2].length>8500000)throw new InputError('Use a JPEG, PNG or WebP photo under 6 MB.');
   const bytes=Buffer.from(match[2],'base64');const valid=match[1]==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';if(!valid||!bytes.length||bytes.length>6*1024*1024)throw new InputError('Invalid photo file.');
   const path=`speaker-editor/${body.requestKey}.${match[1]==='jpeg'?'jpg':match[1]}`;
   const upload=await db.storage.from('speaker_photos').upload(path,bytes,{contentType:`image/${match[1]}`,cacheControl:'31536000',upsert:false});
   if(upload.error){if(!/already exists|duplicate/i.test(upload.error.message))throw Error('Photo upload unavailable');const previous=await db.storage.from('speaker_photos').download(path);if(previous.error||createHash('sha256').update(Buffer.from(await previous.data!.arrayBuffer())).digest('hex')!==createHash('sha256').update(bytes).digest('hex'))throw new InputError('This request changed. Refresh before saving again.',409);}
   fields.image_url=db.storage.from('speaker_photos').getPublicUrl(path).data.publicUrl;
  }
  // Keep any uploaded asset on an ambiguous transport failure; a successful
  // retry reuses its immutable request path. Originals are never overwritten.
  const {data,error}=await db.rpc('admin_mutate_speaker',{p_admin:admin.id,p_request:body.requestKey,p_action:action,p_id:id,p_expected:create?null:body.expectedUpdatedAt,p_data:fields});
  if(error){const status=error.code==='42501'?403:error.code==='40001'||error.code==='23505'?409:error.code==='P0002'?404:['22023','23514','22P02'].includes(error.code)?400:503;return reply(status,{error:status===409?'This speaker changed. Refresh before saving again.':status===403?'This speaker action is outside your access.':status===404?'Speaker not found.':'Unable to save the speaker. Check its details and try again.'});}
  return reply(create?201:200,data);
 }catch(error){if(error instanceof AdminAuthorizationError)return reply(error.statusCode,{error:error.message});if(error instanceof InputError)return reply(error.status,{error:error.message});console.error(JSON.stringify({event:'speaker_editor_unavailable'}));return reply(503,{error:'Speaker management is temporarily unavailable.'});}
};
