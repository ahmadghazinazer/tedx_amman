import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: HEADERS, body: '' };
  }

  // GET /schedule - Public schedule endpoint
  if (event.httpMethod === 'GET') {
    try {
      if(event.queryStringParameters?.edition==='2027'){
        const {data,error}=await supabase.from('event_programmes').select('edition,published,published_at').eq('edition',2027).single();
        const headers={...HEADERS,'Cache-Control':'no-store'};
        if(error||!data)return {statusCode:503,headers,body:JSON.stringify({error:'Programme currently unavailable.'})};
        return {statusCode:200,headers,body:JSON.stringify({edition:2027,sessions:data.published,publishedAt:data.published_at})};
      }
      const { data, error } = await supabase
        .from('event_schedule')
        .select('*')
        .order('order_index', { ascending: true });

      if (error) {
        // Return default hardcoded schedule if table doesn't exist or fails
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify([]) };
      }

      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify(data)
      };
    } catch {
      if (event.queryStringParameters?.edition === '2027') {
        return { statusCode: 503, headers: { ...HEADERS, 'Cache-Control': 'no-store' }, body: JSON.stringify({ error: 'Programme currently unavailable.' }) };
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify([]) };
    }
  }

  return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method Not Allowed' }) };
};
