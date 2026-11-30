import type {Handler} from '@netlify/functions';
import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {getCorsHeaders} from '../shared/admin-security';
import {parsePublicBody,enforcePublicRateLimit,PublicRequestError} from '../shared/public-request';
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false}});
export const handler:Handler=async event=>{
 const headers=getCorsHeaders(event,'POST, OPTIONS');const reply=(statusCode:number,body:unknown)=>({statusCode,headers,body:JSON.stringify(body)});
 if(event.httpMethod==='OPTIONS')return {statusCode:204,headers,body:''};if(event.httpMethod!=='POST')return reply(405,{error:'Method not allowed.'});
 try{const body=parsePublicBody(event),token=String(body.token||''),password=String(body.password||'');
  if(!/^[a-f0-9]{64}$/.test(token))return reply(400,{code:'ACTIVATION_LINK_UNAVAILABLE',error:'This setup link is unavailable. If you already created your password, sign in instead.'});
  await enforcePublicRateLimit(db,event,'curation-account-activate');
  if(password.length<15||Buffer.byteLength(password,'utf8')>72||['password','tedxamman','12345678','qwerty'].some(p=>password.toLowerCase().includes(p)))throw new PublicRequestError('Choose a strong password of at least 15 characters and at most 72 UTF-8 bytes, without common password phrases.',400);
  const {data,error}=await db.rpc('curation_activate_account',{p_hash:createHash('sha256').update(token).digest('hex'),p_password:password});if(error)throw Error('Activation unavailable');if(data!==true)return reply(400,{code:'ACTIVATION_LINK_UNAVAILABLE',error:'This setup link is invalid, already used or expired. Sign in if your password is already set, or contact management for a fresh personal link.'});
  return reply(200,{success:true});
 }catch(error){return reply(error instanceof PublicRequestError?error.statusCode:503,{error:error instanceof PublicRequestError?error.message:'Account setup is temporarily unavailable. Please try again later.'});}
};
