import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { potentialSpeakerInput } from '../shared/potential-speakers';

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event,'GET, POST, PUT, OPTIONS');
  const reply = (statusCode: number, data: unknown) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (event.httpMethod === 'OPTIONS') return reply(204,{});
  if (!['GET','POST','PUT'].includes(event.httpMethod)) return reply(405,{error:'Method not allowed.'});
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return reply(503,{error:'Speaker management is not configured.'});
  const db = createClient(url,key);
  let uploaded: string | undefined;
  let committed = false;
  let rpcAttempted = false;
  let knownRollback = false;
  try {
    const authorization = event.headers.authorization || event.headers.Authorization;
    if (event.httpMethod === 'GET') {
      const admin = Boolean(authorization);
      if (admin) await verifyAdminRequest(authorization,db,['Super Admin','Content Manager','Read-only Viewer','Curation Team'],{pages:['/admin/speakers']});
      let query = db.from('potential_speakers_2027').select(admin ? '*' : 'id,name,title,bio,connection,pillars,image_key,image_url,display_order').order('display_order').order('id');
      if (!admin) query = query.eq('is_visible',true);
      const {data,error} = await query;
      if (error) throw error;
      return reply(200,{speakers:data || []});
    }
    const admin = await verifyAdminRequest(authorization,db,['Super Admin','Content Manager','Curation Team'],{pages:['/admin/speakers']});
    let body: Record<string,unknown>;
    try { body = JSON.parse(event.body || '{}'); } catch { return reply(400,{error:'Invalid request.'}); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reply(400,{error:'Invalid request.'});
    const id = String(body.id || '');
    const version = Number(body.version);
    if (!/^[a-z0-9-]{1,80}$/.test(id) || !Number.isInteger(version) || version<0 || (event.httpMethod==='POST' ? version!==0 : version===0)) return reply(400,{error:'Invalid speaker ID or version.'});
    let data: Record<string,unknown>;
    try {
      if (body.action==='visibility') {
        if (typeof body.is_visible !== 'boolean') throw new Error('Invalid visibility.');
        data = { visibility_only:true,is_visible:body.is_visible };
      } else data = potentialSpeakerInput(body);
    } catch (error) { return reply(400,{error:error instanceof Error ? error.message : 'Invalid profile.'}); }
    if (body.imageBase64 && body.action!=='visibility') {
      const match = String(body.imageBase64).match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match || match[2].length>5600000) return reply(400,{error:'Use a JPEG, PNG or WebP photo under 4 MB.'});
      const bytes = Buffer.from(match[2],'base64');
      const valid = match[1]==='jpeg' ? bytes[0]===255 && bytes[1]===216 && bytes[2]===255 : match[1]==='png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP';
      if (!valid || !bytes.length || bytes.length>4*1024*1024) return reply(400,{error:'Invalid photo file.'});
      uploaded = `potential-2027/${randomUUID()}.${match[1]==='jpeg'?'jpg':match[1]}`;
      const result = await db.storage.from('speaker_photos').upload(uploaded,bytes,{contentType:`image/${match[1]}`,cacheControl:'31536000',upsert:false});
      if (result.error) throw result.error;
      data.image_url = db.storage.from('speaker_photos').getPublicUrl(uploaded).data.publicUrl;
      data.image_key = '';
    }
    rpcAttempted = true;
    const {data: speaker,error} = await db.rpc('admin_save_potential_speaker',{p_admin:admin.id,p_id:id,p_version:version,p_data:data});
    if (error) {
      knownRollback = /^[A-Z0-9]{5}$/.test(error.code || '') || (error.code || '').startsWith('PGRST');
      if (error.code==='40001') return reply(409,{error:'This profile changed. Refresh before saving again.'});
      if (error.code==='42501') return reply(403,{error:'You do not have permission to edit this lineup.'});
      throw error;
    }
    committed = true;
    return reply(event.httpMethod==='POST'?201:200,{speaker});
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return reply(error.statusCode,{error:error.message});
    // Keep SQL and service details out of public responses.
    return reply(503,{error:'Unable to access speaker management. Check the database migration and photo storage configuration.'});
  } finally {
    if (uploaded && !committed && (!rpcAttempted || knownRollback)) await db.storage.from('speaker_photos').remove([uploaded]).catch(()=>{});
  }
};
