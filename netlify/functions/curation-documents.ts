import type{Handler}from'@netlify/functions';
import{createClient}from'@supabase/supabase-js';
import{createHash}from'node:crypto';
import{AdminAuthorizationError,getCorsHeaders,verifyAdminRequest}from'../shared/admin-security';
import{AdminInputError,adminId,adminRecord}from'../shared/admin-input';
import{curationDocument,curationResourceDetails,curationResourceLink}from'../shared/curation-documents';
const MAX_REQUEST_BYTES=15*1024*1024;
export const handler:Handler=async event=>{
 const headers=getCorsHeaders(event,'GET, POST, OPTIONS');const reply=(statusCode:number,value:unknown)=>({statusCode,headers,body:JSON.stringify(value)});
 if(event.httpMethod==='OPTIONS')return{statusCode:204,headers,body:''};if(!['GET','POST'].includes(event.httpMethod))return reply(405,{error:'Method not allowed.'});
 try{
  const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})}});
  const actor=await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin','Curation Team'],{pages:['/admin/curation']});
  // Storage signing uses the service identity, so enforce the same exact
  // Curation membership/management gate for every actor before any route.
  const membership=await db.rpc('curation_require_member',{p_admin:actor.id});
  if(membership.error)throw membership.error;
  if(event.httpMethod==='GET'){
   const candidate=adminId(event.queryStringParameters?.candidate);
   if(event.queryStringParameters?.download){
    const resource=adminId(event.queryStringParameters.download);
    const{data,error}=await db.from('curation_resources').select('storage_path,file_name,kind,status,candidate_id').eq('id',resource).eq('candidate_id',candidate).eq('status','active').maybeSingle();if(error)throw error;
    if(!data||data.kind!=='file')return reply(404,{error:'This file is unavailable or archived.'});
    // Private files are available only after a fresh Curation membership check.
    const signed=await db.storage.from('curation-documents').createSignedUrl(data.storage_path,300,{download:data.file_name});if(signed.error||!signed.data?.signedUrl)throw Error('Download unavailable');
    return reply(200,{url:signed.data.signedUrl,expiresIn:300});
   }
   const{data,error}=await db.rpc('curation_dossier_report',{p_admin:actor.id,p_candidate:candidate});if(error)throw error;return reply(200,data);
  }
  if(!event.body||Buffer.byteLength(event.body)>MAX_REQUEST_BYTES)throw new AdminInputError('Use a request containing one file of at most 10 MB.');
  let parsed;try{parsed=JSON.parse(event.isBase64Encoded?Buffer.from(event.body,'base64').toString('utf8'):event.body);}catch{throw new AdminInputError('Invalid resource request.');}
  const body=adminRecord(parsed);if(Object.keys(body).some(k=>!['action','requestKey','candidateId','version','id','data'].includes(k)))throw new AdminInputError('Invalid resource request.');
  const request=adminId(body.requestKey),candidate=adminId(body.candidateId),action=String(body.action||'');const fields=adminRecord(body.data??{});
  if(action==='save_dossier'){
   if(!Number.isSafeInteger(body.version)||Number(body.version)<0)throw new AdminInputError('Refresh the dossier before saving.');
   const{data,error}=await db.rpc('curation_save_dossier',{p_admin:actor.id,p_request:request,p_candidate:candidate,p_version:body.version,p_data:fields});if(error)throw error;return reply(200,data);
  }
  let metadata:Record<string,unknown>;let id:string|null=null;let version=0;
  if(action==='add_link'){
   if(Object.keys(fields).some(k=>!['title','category','notes','url'].includes(k)))throw new AdminInputError('Invalid resource link field.');
   metadata={...curationResourceDetails(fields),url:curationResourceLink(fields.url)};
  }else if(action==='upload'){
   // Check the prospect before storing a private, immutable file.
   const check=await db.rpc('curation_dossier_report',{p_admin:actor.id,p_candidate:candidate});if(check.error)throw check.error;
   const file=curationDocument(fields),path=`${candidate}/${request}/${file.sha256}.${file.extension}`;
   const upload=await db.storage.from('curation-documents').upload(path,file.bytes,{contentType:file.mime_type,cacheControl:'0',upsert:false});
   if(upload.error){
    if(!/already exists|duplicate/i.test(upload.error.message))throw Error('Private upload unavailable');
    const previous=await db.storage.from('curation-documents').download(path);if(previous.error||!previous.data||createHash('sha256').update(Buffer.from(await previous.data.arrayBuffer())).digest('hex')!==file.sha256)throw new AdminInputError('This request changed. Refresh before uploading again.');
   }
   metadata={title:file.title,category:file.category,notes:file.notes,storage_path:path,file_name:file.file_name,mime_type:file.mime_type,size_bytes:file.size_bytes,sha256:file.sha256};
  }else if(action==='archive'){
   id=adminId(body.id);if(!Number.isSafeInteger(body.version)||Number(body.version)<1||Object.keys(fields).length)throw new AdminInputError('Refresh this resource before archiving.');version=Number(body.version);metadata={};
  }else throw new AdminInputError('Choose a supported dossier action.');
  // Retain uploaded bytes on any ambiguous database/transport failure. Retrying
  // uses the same immutable path and request receipt, never a destructive cleanup.
  const{data,error}=await db.rpc('curation_save_resource',{p_admin:actor.id,p_request:request,p_candidate:candidate,p_action:action,p_id:id,p_version:version,p_data:metadata});if(error)throw error;return reply(200,data);
 }catch(error){
  if(error instanceof AdminAuthorizationError||error instanceof AdminInputError)return reply(error.statusCode,{error:error.message});
  const code=(error as{code?:string}).code||'';const status=code==='42501'?403:code==='40001'||code==='23505'?409:code==='P0002'?404:['22023','22007','22008','22P02','23514','23502','23503'].includes(code)?400:503;
  return reply(status,{error:status===403?'Your Curation access is no longer active.':status===409?'This dossier or resource changed. Refresh before saving again.':status===404?'Speaker prospect or resource not found.':status===400?'Check the dossier, readiness flags, dates or private resource details.':'Private speaker files are temporarily unavailable. Refresh to check the saved state before retrying.'});
 }
};
