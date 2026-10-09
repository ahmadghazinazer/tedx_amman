import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl || '', supabaseKey || '');

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: 'OK' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: 'Method Not Allowed' };

  let adminUser: any;
  try {
    adminUser = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Ticketing Manager'], { pages: ['/admin/registrations', '/admin/unpaid'] });
  } catch (err) {
    const statusCode = err instanceof AdminAuthorizationError ? err.statusCode : 500;
    return { statusCode, headers, body: JSON.stringify({ error: statusCode === 500 ? 'Authentication is temporarily unavailable' : 'Unauthorized' }) };
  }

  try {
    const { ticketId, fullName, email, phoneNumber } = JSON.parse(event.body || '{}');

    if (!ticketId || !fullName || !email) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing required fields' }) };
    }

    // Fetch original ticket for audit log
    const { data: oldTicket, error: fetchError } = await supabase.from('tickets').select('*').eq('id', ticketId).single();
    if (fetchError || !oldTicket) throw new Error('Ticket not found');

    const { error: updateError } = await supabase
      .from('tickets')
      .update({ full_name: fullName, email, phone_number: phoneNumber })
      .eq('id', ticketId);

    if (updateError) throw updateError;

    // Audit Log
    await supabase.from('audit_logs').insert({
      admin_id: adminUser.id,
      action: 'EDIT_TICKET',
      entity_type: 'TICKET',
      entity_id: ticketId,
      new_value_json: JSON.stringify({ fullName, email, phoneNumber }),
      reason: `Admin edited ticket details. Was: ${oldTicket.full_name} (${oldTicket.email})`,
      ip_address: event.headers['client-ip'] || 'unknown',
      user_agent: event.headers['user-agent'] || 'unknown'
    });

    return { statusCode: 200, headers, body: JSON.stringify({ success: true, message: 'Ticket updated successfully' }) };

  } catch (err: any) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
