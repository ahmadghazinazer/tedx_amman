import { trustedClientIp } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import {
  hashInvitationCode,
  normalizeInvitationCode,
  signInvitationAccess,
  type InvitationType,
} from '../shared/invitation-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://TEDxAmman.org';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const HEADERS = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

const WINDOW_MINUTES = 15;
const IP_FAILURE_LIMIT = 10;

const getClientIp = trustedClientIp;

const isInvitationType = (value: unknown): value is InvitationType =>
  value === 'free_ticket' || value === 'organizer' || value === 'interview';

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  const ip = getClientIp(event);
  const userAgent = event.headers['user-agent'] || 'unknown';

  try {
    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    if (!isInvitationType(body.invitationType)) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid invitation request.' }) };
    }

    const code = normalizeInvitationCode(body.code);
    if (code.length < 8 || code.length > 24) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'The invitation code is invalid or unavailable.' }) };
    }

    const pageKey = body.invitationType === 'organizer' ? 'org-invite' : body.invitationType === 'interview' ? 'interview' : 'invite';
    const { data: pageControl } = await supabase.from('page_controls').select('state').eq('page_key', pageKey).maybeSingle();
    if (pageControl && pageControl.state !== 'live') {
      return { statusCode: 423, headers: HEADERS, body: JSON.stringify({ error: 'This invitation page is not accepting access right now.' }) };
    }

    const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
    const { count, error: limitError } = await supabase.from('invitation_access_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('ip_address', ip)
      .eq('succeeded', false)
      .gte('created_at', since);

    if (limitError) return { statusCode: 503, headers: HEADERS, body: JSON.stringify({ error: 'Invitation verification is temporarily unavailable.' }) };

    if ((count || 0) >= IP_FAILURE_LIMIT) {
      return {
        statusCode: 429,
        headers: { ...HEADERS, 'Retry-After': String(WINDOW_MINUTES * 60) },
        body: JSON.stringify({ error: 'Too many attempts. Please try again later.' }),
      };
    }

    const accessJti = crypto.randomUUID();
    const tokenHash = hashInvitationCode(code);
    const { data, error } = await supabase.rpc('grant_invitation_access', {
      p_token_hash: tokenHash,
      p_token_type: body.invitationType,
      p_ip_address: ip,
      p_user_agent: userAgent,
      p_access_jti: accessJti,
    });

    if (error?.code === 'PGRST202' || /grant_invitation_access/i.test(error?.message || '')) {
      console.error('Invitation access migration is missing:', error?.message || 'Unknown error');
      return {
        statusCode: 503,
        headers: HEADERS,
        body: JSON.stringify({ error: 'Invitation access is being updated. Please contact the TEDxAmman Management Team.' }),
      };
    }

    const token = Array.isArray(data) ? data[0] : data;
    const succeeded = !error && Boolean(token?.token_id);
    await supabase.from('invitation_access_attempts').insert({
      token_type: body.invitationType,
      ip_address: ip,
      succeeded,
    });

    if (!succeeded) {
      if (error) console.error('Invitation token consumption failed:', error.message);

      // Distinguish exact failure reason to provide clear candidate feedback
      const { data: matchedToken } = await supabase
        .from('invitation_tokens')
        .select('status, use_count, max_uses, expires_at')
        .eq('token_hash', tokenHash)
        .eq('token_type', body.invitationType)
        .maybeSingle();

      if (matchedToken) {
        if (matchedToken.status === 'exhausted' || (matchedToken.use_count >= matchedToken.max_uses && matchedToken.max_uses > 0)) {
          const typeLabel = body.invitationType === 'interview' ? 'an interview slot' : 'an invitation';
          return {
            statusCode: 400,
            headers: HEADERS,
            body: JSON.stringify({
              error: `This invitation code has already been used to confirm ${typeLabel}.`,
              reason: 'already_used',
            }),
          };
        }
        if (matchedToken.status === 'revoked') {
          return {
            statusCode: 400,
            headers: HEADERS,
            body: JSON.stringify({
              error: 'This invitation code has been replaced or revoked. Please check your latest email or contact TEDxAmman.',
              reason: 'revoked',
            }),
          };
        }
        if (matchedToken.expires_at && new Date(matchedToken.expires_at) <= new Date()) {
          return {
            statusCode: 400,
            headers: HEADERS,
            body: JSON.stringify({
              error: 'This invitation code has expired. Please contact the TEDxAmman team.',
              reason: 'expired',
            }),
          };
        }
      }

      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'The invitation code is invalid. Please check your code and try again.' }) };
    }

    const { data: tokenDefinition, error: tokenDefinitionError } = await supabase
      .from('invitation_tokens')
      .select('metadata')
      .eq('id', token.token_id)
      .maybeSingle();
    if (tokenDefinitionError) throw tokenDefinitionError;
    const ticketType = body.invitationType === 'free_ticket'
      ? String(tokenDefinition?.metadata?.ticket_type || 'Class C Maxima').slice(0, 100)
      : null;

    const accessToken = signInvitationAccess({
      sub: token.token_id,
      invitationType: body.invitationType,
      accessJti,
      label: token.label,
      inviteeName: token.invitee_name,
      inviteeEmail: token.invitee_email,
      ticketType,
    });

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        accessToken,
        invitation: {
          label: token.label,
          inviteeName: token.invitee_name || null,
          inviteeEmail: token.invitee_email || null,
          ticketType,
          remainingUses: Number(token.remaining_uses || 0),
          expiresAt: token.expires_at || null,
        },
      }),
    };
  } catch (error) {
    console.error('Invitation access failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Invitation access is temporarily unavailable.' }) };
  }
};
