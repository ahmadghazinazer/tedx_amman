import type {Handler} from '@netlify/functions';
import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'');
export const handler:Handler=async event=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};const json=(statusCode:number,body:unknown)=>({statusCode,headers,body:JSON.stringify(body)});
 if(event.httpMethod!=='POST')return json(405,{error:'Method not allowed.'});
 const auth=event.headers.authorization||event.headers.Authorization||'';const token=auth.match(/^Bearer (wa_[a-f0-9]{64})$/)?.[1];if(!token)return json(401,{error:'Device authentication required.'});
 if(!event.body||Buffer.byteLength(event.body)>20000)return json(413,{error:'Invalid device request size.'});
 let body:Record<string,unknown>;try{body=JSON.parse(event.body);if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return json(400,{error:'Invalid device request.'});}
 if(!['poll','finish','inbound'].includes(String(body.action))||!body.input||typeof body.input!=='object'||Array.isArray(body.input))return json(400,{error:'Invalid device action.'});
 try{const {data,error}=await db.rpc('whatsapp_bridge_exchange',{p_hash:createHash('sha256').update(token).digest('hex'),p_action:body.action,p_input:body.input});if(error)return json(error.code==='42501'?401:409,{error:'Device request was not accepted.'});return json(200,data);}catch{return json(503,{error:'Device service unavailable.'});}
};
