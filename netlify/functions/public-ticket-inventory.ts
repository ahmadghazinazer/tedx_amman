import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { getCorsHeaders } from '../shared/admin-security';
import { readyCardGateway } from '../shared/card-gateway';
import { loadTicketAvailability } from '../shared/ticket-availability';

const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
export const handler: Handler = async event => {
  const headers = { ...getCorsHeaders(event,'GET, OPTIONS'), 'Cache-Control': 'no-store', 'Netlify-CDN-Cache-Control': 'no-store' };
  if(event.httpMethod==='OPTIONS') return {statusCode:204,headers,body:''};
  if(event.httpMethod!=='GET') return {statusCode:405,headers,body:'Method not allowed'};
  try {
    const [availability, mode] = await Promise.all([loadTicketAvailability(db), readyCardGateway(db)]);
    return {statusCode:200,headers,body:JSON.stringify({...availability, cardPaymentsAvailable:Boolean(mode)})};
  }
  catch { return {statusCode:503,headers,body:JSON.stringify({error:'Ticket availability cannot be verified. Please try again later.'})}; }
};
