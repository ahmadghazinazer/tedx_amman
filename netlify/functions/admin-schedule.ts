import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { AdminInputError, adminId, adminRecord, adminText, parseAdminBody } from '../shared/admin-input';

const supabase = createClient(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');

function scheduleFields(payload: Record<string, unknown>) {
  const title = adminText(payload.title, 'Title', 400, true);
  const duration = adminText(payload.duration, 'Duration', 100, true);
  const time_range = adminText(payload.time_range, 'Time range', 200, true);
  const description = adminText(payload.description, 'Description', 4000);
  const icon = adminText(payload.icon, 'Icon', 100) || 'FiClock';
  if (payload.highlight !== undefined && typeof payload.highlight !== 'boolean') throw new AdminInputError('Highlight must be true or false.');
  const included = payload.included ?? [];
  if (!Array.isArray(included) || included.length > 50 || included.some(item => typeof item !== 'string' || item.length > 400)) throw new AdminInputError('Included items must be a list of short text values.');
  const order_index = payload.order_index ?? 0;
  if (!Number.isSafeInteger(order_index) || Number(order_index) < 0) throw new AdminInputError('Order must be a nonnegative integer.');
  return { title, duration, time_range, description, icon, highlight: payload.highlight ?? false, included, order_index, updated_at: new Date().toISOString() };
}

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event, 'GET, POST, PUT, DELETE, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  try {
    if(event.queryStringParameters?.edition==='2027'){
      const admin=await verifyAdminRequest(event.headers.authorization || event.headers.Authorization,supabase,
        ['Super Admin','Content Manager','Curation Team'],{pages:['/admin/schedule-builder','/admin/curation']});
      const reply=(statusCode:number,data:unknown)=>({statusCode,headers,body:JSON.stringify(data)});
      if(event.httpMethod==='GET'){
        const {data,error}=await supabase.from('event_programmes').select('edition,revision,draft,published,published_at').eq('edition',2027).single();
        if(error)throw error;
        return reply(200,data);
      }
      if(event.httpMethod!=='PUT')return reply(405,{error:'Method not allowed.'});
      const input=adminRecord(parseAdminBody(event.body,event.isBase64Encoded));
      if(!Number.isSafeInteger(input.revision)||!['save','publish','unpublish'].includes(String(input.action)))throw new AdminInputError('Invalid programme update.');
      let draft=null;
      if(input.action==='save'){
        if(!Array.isArray(input.draft)||input.draft.length>200)throw new AdminInputError('A list of up to 200 sessions is required.');
        draft=input.draft.map(row=>{
          const item=adminRecord(row);
          return {id:adminId(item.id),title:adminText(item.title,'Title',400,true),time_range:adminText(item.time_range,'Session time',200,true),
            duration:adminText(item.duration,'Duration',100),description:adminText(item.description,'Description',4000)};
        });
        if(new Set(draft.map(item=>item.id)).size!==draft.length)throw new AdminInputError('Session identifiers must be unique.');
      }
      const {data,error}=await supabase.rpc('edit_event_programme',{p_admin:admin.id,p_edition:2027,p_revision:input.revision,p_action:input.action,p_draft:draft});
      if(error?.code==='PT409')return reply(409,{error:error.message});
      if(error?.code==='22023')return reply(400,{error:error.message});
      if(error?.code==='42501')return reply(403,{error:'Programme access denied.'});
      if(error)throw error;
      return reply(200,data);
    }
    await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Content Manager'], { pages: ['/admin/schedule-builder'] });
    if (event.httpMethod === 'GET') {
      const { data, error } = await supabase.from('event_schedule').select('*').order('order_index', { ascending: true });
      if (error) throw error;
      return { statusCode: 200, headers, body: JSON.stringify(data || []) };
    }
    if (!['POST', 'PUT', 'DELETE'].includes(event.httpMethod)) return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
    const body = parseAdminBody(event.body, event.isBase64Encoded);
    if (event.httpMethod === 'PUT' && event.path.endsWith('/bulk-reorder')) {
      if (!Array.isArray(body) || body.length > 500) throw new AdminInputError('A schedule order list is required.');
      const items = body.map((value, index) => {
        const item = adminRecord(value);
        if (item.order_index !== index) throw new AdminInputError('Order indexes must be consecutive.');
        return { id: adminId(item.id), order_index: index };
      });
      if (new Set(items.map(item => item.id)).size !== items.length) throw new AdminInputError('Duplicate schedule IDs.');
      const { error } = await supabase.rpc('reorder_event_schedule', { p_items: items });
      if (error) {
        if (error.code === '22023') return { statusCode: 409, headers, body: JSON.stringify({ error: 'The schedule changed. Refresh it and try again.' }) };
        throw error;
      }
      return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
    }
    const payload = adminRecord(body);
    if (event.httpMethod === 'DELETE') {
      const { data, error } = await supabase.from('event_schedule').delete().eq('id', adminId(payload.id)).select('id').maybeSingle();
      if (error) throw error;
      return { statusCode: data ? 200 : 404, headers, body: JSON.stringify(data ? { success: true } : { error: 'Session not found' }) };
    }
    const fields = scheduleFields(payload);
    const query = event.httpMethod === 'POST'
      ? supabase.from('event_schedule').insert(fields)
      : supabase.from('event_schedule').update(fields).eq('id', adminId(payload.id));
    const { data, error } = await query.select().single();
    if (error) throw error;
    return { statusCode: event.httpMethod === 'POST' ? 201 : 200, headers, body: JSON.stringify(data) };
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError || error instanceof AdminInputError ? error.statusCode : 500;
    if (statusCode === 500) console.error('Schedule management failed:', error);
    return { statusCode, headers, body: JSON.stringify({ error: error instanceof Error && statusCode !== 500 ? error.message : 'Unable to manage the schedule. Confirm the schedule migration is installed.' }) };
  }
};
