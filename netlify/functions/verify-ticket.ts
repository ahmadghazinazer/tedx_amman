import { AdminInputError, adminRecord, parseAdminBody } from '../shared/admin-input';
import { getCorsHeaders } from '../shared/admin-security';
import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, verifyAdminRequest } from '../shared/admin-security';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('FATAL: Supabase credentials are not configured.');
}

const supabase = createClient(supabaseUrl || '', supabaseKey || '');
const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

const normalizeTicketId = (value: unknown): string | null => {
  const raw = String(value || '').trim();
  const match = raw.match(UUID_PATTERN);
  return match ? match[0].toLowerCase() : null;
};

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  // Handle preflight OPTIONS request
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    const decodedUser = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      supabase,
      ['Super Admin', 'Ticketing Manager', 'Check-in Scanner'], { pages: ['/admin/scanner'] });

    const { ticketId: rawTicketId, scannedByName } = adminRecord(parseAdminBody(event.body, event.isBase64Encoded));
    const ticketId = normalizeTicketId(rawTicketId);

    if (!ticketId) {
      return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: 'This QR code is not a valid TEDxAmman ticket.' }) };
    }

    const { data, error } = await supabase.rpc('admin_check_in_ticket', {
      p_ticket_id: ticketId, p_admin_id: decodedUser.id,
      p_scanner_name: String(scannedByName || decodedUser.username).trim().slice(0, 100),
    });
    if (error) throw error;
    if (!data || typeof data.success !== 'boolean') throw new Error('Invalid scan response');
    return { statusCode: data.statusCode || (data.success ? 200 : 409), headers, body: JSON.stringify(data) };

  } catch (err: any) {
    if (err instanceof AdminInputError) return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: err.message }) };
    if (err instanceof AdminAuthorizationError) {
      return { statusCode: err.statusCode, headers, body: JSON.stringify({ success: false, error: err.statusCode === 500 ? 'Authentication is temporarily unavailable' : 'Unauthorized' }) };
    }
    console.error('Verification error:', err);
    return { statusCode: 500, headers, body: JSON.stringify({ success: false, error: 'Internal Server Error' }) };
  }
};
