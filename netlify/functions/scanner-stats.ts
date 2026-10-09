import { readAllPages } from '../shared/paginated-read';
import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl || '', supabaseKey || '');

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'GET, OPTIONS');

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: 'OK' };

  try {
    await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      supabase,
      ['Super Admin', 'Ticketing Manager', 'Check-in Scanner'], { pages: ['/admin/scanner'] });

    if (event.httpMethod !== 'GET') return { statusCode: 405, headers, body: 'Method not allowed' };
    // Get all valid tickets with type info
    const { data: tickets, error } = await readAllPages((from, to) => supabase
      .from('tickets')
      .select('ticket_type, scan_status, status, payment_status, scanned_at')
      .eq('status', 'VALID').order('id').range(from, to));

    if (error) throw error;

    const allTickets = tickets || [];
    const totalValid = allTickets.length;
    const totalScanned = allTickets.filter((t: any) => t.scan_status === 'SCANNED').length;

    // Ticket type breakdown
    const typeBreakdown: Record<string, { total: number, scanned: number }> = {};
    allTickets.forEach((t: any) => {
      const type = t.ticket_type || 'Unknown';
      if (!typeBreakdown[type]) typeBreakdown[type] = { total: 0, scanned: 0 };
      typeBreakdown[type].total++;
      if (t.scan_status === 'SCANNED') typeBreakdown[type].scanned++;
    });

    // Arrival rate: scans in last 5 minutes / 5
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const recentScans = allTickets.filter((t: any) =>
      t.scan_status === 'SCANNED' && t.scanned_at && t.scanned_at > fiveMinAgo
    ).length;
    const arrivalRate = Math.round(recentScans / 5);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        totalValid,
        totalScanned,
        scanPercentage: totalValid > 0 ? Math.round((totalScanned / totalValid) * 100) : 0,
        typeBreakdown,
        arrivalRate,
      })
    };

  } catch (err: any) {
    const statusCode = err instanceof AdminAuthorizationError ? err.statusCode : 500;
    return {
      statusCode,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: false,
        error: statusCode === 500 ? 'Authentication is temporarily unavailable' : 'Unauthorized',
      }),
    };
  }
};
