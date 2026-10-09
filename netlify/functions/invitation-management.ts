import { getCorsHeaders } from '../shared/admin-security';
import { trustedClientIp } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { AdminAuthorizationError, verifyAdminRequest } from '../shared/admin-security';
import { EMAIL_CONFIG, invalidateSmtpRuntime, sendSecureEmail } from '../shared/email-utils';
import { renderInvitationEmail } from '../shared/invitation-email-templates';
import { TEAM_MEMBER_CC } from '../shared/email-presentation';
import {
  createInvitationCode,
  formatInvitationCode,
  hashInvitationCode,
  type InvitationType,
} from '../shared/invitation-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const TICKET_TYPES = [
  'Class C Maxima',
  'Class B Media',
  'Class A Prima',
  'Orchestra Class (VIP)',
  'Networking Class + Luxury Dinner',
] as const;



const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const getClientIp = trustedClientIp;

const isInvitationType = (value: unknown): value is InvitationType =>
  value === 'free_ticket' || value === 'organizer' || value === 'interview';

const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value) && value.length <= 320;

const loadEmailAsset = (fileName: string) => {
  try {
    const filePath = path.join(process.cwd(), 'src', 'assets', fileName);
    return fs.existsSync(filePath) ? fs.readFileSync(filePath) : null;
  } catch {
    return null;
  }
};

const invitationHero = loadEmailAsset('tedxamman_54968990630_o.jpg');
const sendInvitationToRecipient = async ({
  invitationType,
  inviteeName,
  inviteeEmail,
  formattedCode,
  ticketType,
  expiresAt,
  adminId,
}: {
  invitationType: InvitationType;
  inviteeName: string;
  inviteeEmail: string;
  formattedCode: string;
  ticketType?: string | null;
  expiresAt?: string | null;
  adminId: string;
}) => {
  const isFreeTicket = invitationType === 'free_ticket';
  const isInterview = invitationType === 'interview';
  const invitationUrl = isFreeTicket
    ? 'https://tedxamman.org/invite'
    : isInterview
      ? 'https://tedxamman.org/interview'
      : 'https://tedxamman.org/org-invite';
  const expiryLabel = expiresAt
    ? new Date(expiresAt).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Amman' })
    : 'No fixed expiry';
  const attachments = [
    ...(invitationHero ? [{ filename: 'tedxamman-stage.jpg', content: invitationHero, cid: 'invitationHero' }] : []),
  ];

  return sendSecureEmail({
    from: `"TEDxAmman Management Team" <${EMAIL_CONFIG.SMTP_USER}>`,
    to: inviteeEmail,
    cc: invitationType === 'organizer' ? [...TEAM_MEMBER_CC] : 'team-management@tedxamman.org',
    bcc: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
    subject: isFreeTicket
      ? `Your TEDxAmman ${ticketType || 'Complimentary Ticket'} Invitation`
      : isInterview
        ? 'Your TEDxAmman Interview Invitation'
        : 'Your TEDxAmman Organizer Invitation',
    emailType: isFreeTicket
      ? 'FREE_TICKET_INVITATION_SENT'
      : isInterview
        ? 'INTERVIEW_INVITATION_SENT'
        : 'ORGANIZER_INVITATION_SENT',
    adminId,
    attachments,
    html: renderInvitationEmail({
      invitationType,
      inviteeName,
      inviteeEmail,
      formattedCode,
      ticketType,
      expiresAtLabel: expiryLabel,
      invitationUrl,
      hasHero: Boolean(invitationHero),
    }),
  });
};

const notifyLifecycle = async (subject: string, title: string, details: Array<[string, unknown]>, adminId: string) => {
  const rows = details.map(([label, value]) => `<tr><td style="padding:9px 12px;color:#777;border-bottom:1px solid #252525">${escapeHtml(label)}</td><td style="padding:9px 12px;color:#fff;text-align:right;border-bottom:1px solid #252525">${escapeHtml(value)}</td></tr>`).join('');
  return sendSecureEmail({
    from: `"TEDxAmman Invitations" <${EMAIL_CONFIG.SMTP_USER}>`,
    to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
    subject,
    html: `<!doctype html><html><body style="margin:0;background:#050505;color:#ddd;font-family:Arial,sans-serif"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center"><table width="600" style="max-width:600px;width:100%;background:#111;border:1px solid #292929;border-radius:16px;overflow:hidden"><tr><td style="height:5px;background:#e62b1e"></td></tr><tr><td style="padding:26px 34px;background:#090909"><b style="font-size:24px;color:#e62b1e">TEDx</b><b style="font-size:24px;color:#fff">Amman</b><span style="float:right;color:#777;font-size:10px;letter-spacing:2px">INVITATION SECURITY</span></td></tr><tr><td style="padding:32px 34px"><h1 style="margin:0 0 22px;color:#fff;font-size:22px">${escapeHtml(title)}</h1><table width="100%" cellpadding="0" cellspacing="0" style="background:#080808;border:1px solid #252525;border-radius:10px">${rows}</table><p style="margin:22px 0 0;color:#666;font-size:12px">The plaintext invitation code is intentionally excluded from email and audit records. The archive receives this lifecycle notice by secure BCC.</p></td></tr></table></td></tr></table></body></html>`,
    emailType: 'INVITATION_TOKEN_LIFECYCLE',
    adminId,
  });
};

export const handler: Handler = async (event) => {
  const HEADERS = getCorsHeaders(event, 'GET, POST, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };

  try {
    const admin = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      supabase,
      ['Super Admin', 'Ticketing Manager'], { pages: ['/admin/invitations'] });
    const ip = getClientIp(event);
    const userAgent = event.headers['user-agent'] || 'unknown';

    if (event.httpMethod === 'GET') {
      const [tokenResult, useResult, auditResult] = await Promise.all([
        supabase.from('invitation_tokens')
          .select('id, token_last4, token_type, label, invitee_name, invitee_email, notes, metadata, status, max_uses, use_count, expires_at, last_used_at, revocation_reason, revoked_at, created_at, updated_at, created_by_admin_id')
          .order('created_at', { ascending: false }),
        supabase.from('invitation_token_uses')
          .select('id, token_id, used_at, participant_name, participant_email, completion_status, ip_address, metadata')
          .order('used_at', { ascending: false }).limit(500),
        supabase.from('invitation_token_audit')
          .select('id, token_id, action, actor_username, reason, created_at')
          .order('created_at', { ascending: false }).limit(300),
      ]);
      if (tokenResult.error) throw tokenResult.error;
      if (useResult.error) throw useResult.error;
      if (auditResult.error) throw auditResult.error;

      const tokens = (tokenResult.data || []).map(token => ({
        ...token,
        uses: (useResult.data || []).filter(use => use.token_id === token.id),
      }));
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ tokens, audit: auditResult.data || [] }) };
    }

    if (event.httpMethod !== 'POST') {
      return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
    }

    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    const action = String(body.action || '');

    if (action === 'generate') {
      if (!isInvitationType(body.tokenType)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Choose a valid invitation type.' }) };
      }
      const label = String(body.label || '').trim().slice(0, 200);
      if (!label) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'A label is required.' }) };
      const inviteeName = String(body.inviteeName || '').trim().slice(0, 200);
      const inviteeEmail = String(body.inviteeEmail || '').trim().toLowerCase().slice(0, 320);
      if (inviteeEmail && !isEmail(inviteeEmail)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Enter a valid recipient email address.' }) };
      }
      const ticketType = body.tokenType === 'free_ticket' ? String(body.ticketType || '') : '';
      if (body.tokenType === 'free_ticket' && !TICKET_TYPES.includes(ticketType as typeof TICKET_TYPES[number])) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Choose the ticket type assigned to this invitation.' }) };
      }
      const maxUses = inviteeEmail ? 1 : Math.min(1000, Math.max(1, Number(body.maxUses) || 1));
      const expiresAt = body.expiresAt ? new Date(String(body.expiresAt)) : null;
      if (expiresAt && Number.isNaN(expiresAt.getTime())) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Enter a valid expiration date.' }) };
      }
      if (expiresAt && expiresAt.getTime() <= Date.now() + 60_000) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'The invitation expiration must be in the future.' }) };
      }

      const code = createInvitationCode(12);
      const formattedCode = formatInvitationCode(code);
      const insertRow = {
        token_hash: hashInvitationCode(code),
        token_last4: code.slice(-4),
        token_type: body.tokenType,
        label,
        invitee_name: inviteeName || null,
        invitee_email: inviteeEmail || null,
        notes: String(body.notes || '').trim().slice(0, 4000) || null,
        max_uses: maxUses,
        expires_at: expiresAt?.toISOString() || null,
        created_by_admin_id: admin.id,
        metadata: {
          ticket_type: ticketType || null,
          recipient_delivery_requested: Boolean(inviteeEmail),
          recipient_delivery_status: inviteeEmail ? 'PENDING' : 'NOT_REQUESTED',
        },
      };
      const { data: token, error } = await supabase.from('invitation_tokens').insert(insertRow).select('*').single();
      if (error) throw error;

      const auditResults = await Promise.all([
        supabase.from('invitation_token_audit').insert({
          token_id: token.id, action: 'TOKEN_CREATED', admin_id: admin.id, actor_username: admin.username,
          new_value_json: { ...insertRow, token_hash: '[HMAC-SHA256]' },
          reason: 'Invitation token generated from the Super Admin panel', ip_address: ip, user_agent: userAgent,
        }),
        supabase.from('audit_logs').insert({
          admin_id: admin.id, action: 'CREATE_INVITATION_TOKEN', entity_type: 'INVITATION_TOKEN', entity_id: token.id,
          new_value_json: { token_type: body.tokenType, label, token_last4: code.slice(-4), max_uses: maxUses },
          reason: 'Secure invitation token generated', ip_address: ip, user_agent: userAgent,
        }),
      ]);
      const auditFailure = auditResults.find(result => result.error)?.error;
      if (auditFailure) throw new Error(`Required invitation audit logging failed: ${auditFailure.message}`);

      invalidateSmtpRuntime();
      const notification = await notifyLifecycle(
        'TEDxAmman Invitation Token Created',
        'Invitation token created',
        [['Type', body.tokenType], ['Label', label], ['Masked code', `********${code.slice(-4)}`], ['Maximum uses', maxUses], ['Created by', admin.username]],
        admin.id,
      );

      let recipientNotification = null;
      if (inviteeEmail) {
        recipientNotification = await sendInvitationToRecipient({
          invitationType: body.tokenType,
          inviteeName,
          inviteeEmail,
          formattedCode,
          ticketType: ticketType || null,
          expiresAt: expiresAt?.toISOString() || null,
          adminId: admin.id,
        });
        const deliveryStatus = recipientNotification.success ? 'SENT' : 'FAILED';
        await Promise.all([
          supabase.from('invitation_tokens').update({
            metadata: {
              ...insertRow.metadata,
              recipient_delivery_status: deliveryStatus,
              recipient_delivery_at: new Date().toISOString(),
            },
            updated_at: new Date().toISOString(),
          }).eq('id', token.id),
          supabase.from('invitation_token_audit').insert({
            token_id: token.id,
            action: recipientNotification.success ? 'INVITATION_EMAIL_SENT' : 'INVITATION_EMAIL_FAILED',
            admin_id: admin.id,
            actor_username: admin.username,
            new_value_json: { recipient: inviteeEmail, ticket_type: ticketType || null, delivery_status: deliveryStatus },
            reason: recipientNotification.success ? 'Invitation delivered to the assigned recipient' : recipientNotification.error,
            ip_address: ip,
            user_agent: userAgent,
          }),
        ]);
      }

      return {
        statusCode: 201,
        headers: HEADERS,
        body: JSON.stringify({
          token: { ...token, plaintextCode: formattedCode },
          notificationSent: notification.success,
          notificationWarning: notification.error || null,
          recipientEmailSent: recipientNotification?.success || false,
          recipientEmailWarning: recipientNotification?.error || null,
        }),
      };
    }

    if (['revoke', 'restore', 'delete'].includes(action)) {
      const tokenId = String(body.tokenId || '');
      const { data: previous, error: fetchError } = await supabase.from('invitation_tokens').select('*').eq('id', tokenId).maybeSingle();
      if (fetchError || !previous) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Invitation token not found.' }) };

      const nextStatus = action === 'restore' ? 'active' : action === 'delete' ? 'deleted' : 'revoked';
      if (action === 'restore' && (previous.use_count >= previous.max_uses || (previous.expires_at && new Date(previous.expires_at) <= new Date()))) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'An exhausted or expired token cannot be restored.' }) };
      }
      const reason = String(body.reason || '').trim().slice(0, 500) || `${action} requested by ${admin.username}`;
      const update = {
        status: nextStatus,
        updated_at: new Date().toISOString(),
        revoked_at: action === 'restore' ? null : new Date().toISOString(),
        revoked_by_admin_id: action === 'restore' ? null : admin.id,
        revocation_reason: action === 'restore' ? null : reason,
      };
      const { data: token, error } = await supabase.from('invitation_tokens').update(update).eq('id', tokenId).select('*').single();
      if (error) throw error;

      const auditAction = action === 'restore' ? 'TOKEN_RESTORED' : action === 'delete' ? 'TOKEN_DELETED' : 'TOKEN_REVOKED';
      const auditResults = await Promise.all([
        supabase.from('invitation_token_audit').insert({
          token_id: tokenId, action: auditAction, admin_id: admin.id, actor_username: admin.username,
          old_value_json: { status: previous.status }, new_value_json: { status: nextStatus },
          reason, ip_address: ip, user_agent: userAgent,
        }),
        supabase.from('audit_logs').insert({
          admin_id: admin.id, action: auditAction, entity_type: 'INVITATION_TOKEN', entity_id: tokenId,
          old_value_json: { status: previous.status }, new_value_json: { status: nextStatus },
          reason, ip_address: ip, user_agent: userAgent,
        }),
      ]);
      const auditFailure = auditResults.find(result => result.error)?.error;
      if (auditFailure) throw new Error(`Required invitation audit logging failed: ${auditFailure.message}`);
      invalidateSmtpRuntime();
      const notification = await notifyLifecycle(
        `TEDxAmman Invitation Token ${action === 'restore' ? 'Restored' : action === 'delete' ? 'Deleted' : 'Revoked'}`,
        `Invitation token ${action}d`,
        [['Type', previous.token_type], ['Label', previous.label], ['Masked code', `********${previous.token_last4}`], ['New status', nextStatus], ['Changed by', admin.username], ['Reason', reason]],
        admin.id,
      );
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ token, notificationSent: notification.success, notificationWarning: notification.error || null }) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid invitation management action.' }) };
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError ? error.statusCode : 500;
    const message = error instanceof AdminAuthorizationError ? error.message : 'Unable to manage invitation tokens.';
    console.error('Invitation management failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
