import type {Handler} from '@netlify/functions';import {createHash} from 'node:crypto';import {createClient} from '@supabase/supabase-js';
import {getCorsHeaders} from '../shared/admin-security';import {parsePublicBody,enforcePublicRateLimit,PublicRequestError} from '../shared/public-request';
class ActivationLinkError extends PublicRequestError { constructor(){super('This password setup link is unavailable. If you already created your password, continue to sign in.',400);} }
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false}});
export const handler:Handler=async event=>{const headers=getCorsHeaders(event,'POST, OPTIONS');if(event.httpMethod==='OPTIONS')return {statusCode:204,headers,body:''};if(event.httpMethod!=='POST')return {statusCode:405,headers,body:JSON.stringify({error:'Method not allowed'})};
 try{const body=parsePublicBody(event),token=String(body.token||''),password=String(body.password||'');if(!/^[a-f0-9]{64}$/.test(token))throw new ActivationLinkError();
  await enforcePublicRateLimit(db,event,'sponsor-account-activate');
  if(password.length<15||Buffer.byteLength(password,'utf8')>72||['password','tedxamman','12345678','qwerty'].some(term=>password.toLowerCase().includes(term)))throw new PublicRequestError('Choose a strong password of at least 15 characters, up to 72 bytes, without common password phrases.',400);
  const {data,error}=await db.rpc('sponsor_activate_account',{p_hash:createHash('sha256').update(token).digest('hex'),p_password:password});if(error)throw Error('Activation unavailable');if(data!==true)throw new ActivationLinkError();
  return {statusCode:200,headers,body:JSON.stringify({success:true})};
 }catch(error){return {statusCode:error instanceof PublicRequestError?error.statusCode:500,headers,body:JSON.stringify({...error instanceof ActivationLinkError?{code:'ACTIVATION_LINK_UNAVAILABLE'}:{},error:error instanceof PublicRequestError?error.message:'Account activation is temporarily unavailable. Please try again.'})};}
};
