// Shared server-only invitation security module. This file is not a public Netlify endpoint.
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export type InvitationType = 'free_ticket' | 'organizer' | 'interview';

export interface InvitationAccessClaims {
  sub: string;
  invitationType: InvitationType;
  accessJti: string;
  label?: string;
  inviteeName?: string | null;
  inviteeEmail?: string | null;
  ticketType?: string | null;
}

export interface InvitationTicketDeliveryClaims {
  sub: string;
  orderId: string;
}

const getAccessSecret = () => process.env.INVITATION_ACCESS_SECRET || process.env.JWT_SECRET || '';
const getTokenPepper = () => process.env.INVITATION_TOKEN_PEPPER || process.env.JWT_SECRET || '';

export const normalizeInvitationCode = (value: unknown) =>
  String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 32);

export const hashInvitationCode = (value: unknown) => {
  const pepper = getTokenPepper();
  if (!pepper) throw new Error('Invitation token security is not configured');
  return crypto.createHmac('sha256', pepper).update(`TEDxAmman-invitation:${normalizeInvitationCode(value)}`).digest('hex');
};

export const createInvitationCode = (length = 12) => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let value = '';
  while (value.length < length) value += alphabet[crypto.randomInt(0, alphabet.length)];
  return value;
};

export const formatInvitationCode = (value: string) =>
  normalizeInvitationCode(value).replace(/(.{4})(?=.)/g, '$1-');

export const signInvitationAccess = (claims: InvitationAccessClaims) => {
  const secret = getAccessSecret();
  if (!secret) throw new Error('Invitation access signing is not configured');
  return jwt.sign(claims, secret, {
    algorithm: 'HS256',
    issuer: 'TEDxAmman-invitations',
    audience: 'TEDxAmman-invitation-pages',
    jwtid: claims.accessJti,
    expiresIn: '2h',
  });
};

export const verifyInvitationAccess = (token: unknown, expectedType: InvitationType): InvitationAccessClaims => {
  const secret = getAccessSecret();
  if (!secret || typeof token !== 'string' || !token) throw new Error('Invitation access is not authorized');

  const claims = jwt.verify(token, secret, {
    algorithms: ['HS256'],
    issuer: 'TEDxAmman-invitations',
    audience: 'TEDxAmman-invitation-pages',
  }) as InvitationAccessClaims;

  if (!claims.sub || !claims.accessJti || claims.invitationType !== expectedType) {
    throw new Error('Invitation access is not authorized');
  }
  return claims;
};

export const signInvitationTicketDelivery = (ticketId: string, orderId: string) => {
  const secret = getAccessSecret();
  if (!secret) throw new Error('Invitation ticket delivery signing is not configured');
  return jwt.sign({ sub: ticketId, orderId }, secret, {
    algorithm: 'HS256',
    issuer: 'TEDxAmman-invitations',
    audience: 'TEDxAmman-invitation-ticket-delivery',
    jwtid: crypto.randomUUID(),
    expiresIn: '15m',
  });
};

export const verifyInvitationTicketDelivery = (token: unknown): InvitationTicketDeliveryClaims => {
  const secret = getAccessSecret();
  if (!secret || typeof token !== 'string' || !token) {
    throw new Error('Invitation ticket delivery is not authorized');
  }

  const claims = jwt.verify(token, secret, {
    algorithms: ['HS256'],
    issuer: 'TEDxAmman-invitations',
    audience: 'TEDxAmman-invitation-ticket-delivery',
  }) as InvitationTicketDeliveryClaims;

  if (!claims.sub || !claims.orderId) throw new Error('Invitation ticket delivery is not authorized');
  return claims;
};
