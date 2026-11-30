import type {Handler} from '@netlify/functions';
import{createClient}from'@supabase/supabase-js';
import{verifyAdminRequest,AdminAuthorizationError,getCorsHeaders}from'../shared/admin-security';
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false}});
export const handler:Handler=async event=>{
 const headers=getCorsHeaders(event,'POST, OPTIONS');const reply=(statusCode:number,body:unknown)=>({statusCode,headers,body:JSON.stringify(body)});
 if(event.httpMethod==='OPTIONS')return{statusCode:204,headers,body:''};if(event.httpMethod!=='POST')return reply(405,{error:'Method not allowed.'});
 try{const admin=await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin','Content Manager','Curation Team'],{pages:['/admin/speakers']});let b;try{b=JSON.parse(event.body||'{}');}catch{return reply(400,{error:'Invalid intake request.'});}
 if(!b||!/^([a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i.test(String(b.requestKey||''))||!['OPEN','CLOSED'].includes(b.status)||!['OPEN','CLOSED'].includes(b.expected))return reply(400,{error:'Refresh the nomination status before saving.'});
 const{data,error}=await db.rpc('curation_set_nomination_intake',{p_admin:admin.id,p_request:b.requestKey,p_expected:b.expected,p_status:b.status});if(error)return reply(error.code==='40001'?409:error.code==='42501'?403:503,{error:error.code==='40001'?'The intake status changed. Refresh and try again.':'Unable to change nomination intake.'});return reply(200,data);
 }catch(error){return reply(error instanceof AdminAuthorizationError?error.statusCode:503,{error:error instanceof AdminAuthorizationError?error.message:'Nomination intake is temporarily unavailable.'});}
};
