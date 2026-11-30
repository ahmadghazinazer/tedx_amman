import { canAccessAdminRoute } from '../../src/utils/admin-permissions';
// Shared server-only authorization module. This file is not a public Netlify endpoint.
import jwt from 'jsonwebtoken';
import type { SupabaseClient } from '@supabase/supabase-js';

// Curation accounts are provisioned through their membership workflow.
export const MANAGED_ADMIN_ROLES = ['Check-in Scanner', 'Read-only Viewer', 'Ticketing Manager', 'Content Manager', 'Communications Lead', 'Sponsorship Team'] as const;
export const LOGIN_ADMIN_ROLES: readonly string[] = [...MANAGED_ADMIN_ROLES, 'Curation Team'];

export const SUPER_ADMIN_USERNAMES = [
  'ahmadnazertedxamman',
  'tareqsarayjitedxamman',
] as const;

export function getAllowedCorsOrigin(eventOrigin?: string): string {
  const origin = (eventOrigin || '').trim();
  let configured = 'https://tedxamman.org';
  try { configured = new URL(process.env.ALLOWED_ORIGIN || configured).origin; } catch { /* Keep the official origin. */ }
  if (!origin) return configured;

  const allowed = new Set([
    'https://tedxamman.org', 'https://www.tedxamman.org',
    ...[configured, process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.DEPLOY_URL]
      .filter((value): value is string => Boolean(value)).map(value => {
        try { return new URL(value).origin; } catch { return ''; }
      }),
  ]);
  if (allowed.has(origin)) return origin;
  if (process.env.CONTEXT !== 'production' && process.env.NETLIFY_DEV === 'true'
    && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;

  return configured;
}

export function getCorsHeaders(
  event: { headers: Record<string, string | undefined> },
  methods = 'GET, POST, PUT, DELETE, OPTIONS'
) {
  const origin = event.headers['origin'] || event.headers['Origin'] || '';
  return {
    'Access-Control-Allow-Origin': getAllowedCorsOrigin(origin),
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Allow-Methods': methods,
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Vary': 'Origin',
  };
}

export interface AuthorizedAdmin {
  id: string;
  sub: string;
  username: string;
  role: string;
  sessionVersion: number;
  pageAccess?: string[] | null;
  sessionId?: string;
  expiresAt?: number;
  setupOnly?: boolean;
}

interface AdminTokenClaims {
  id?: string;
  sub?: string;
  username?: string;
  role?: string;
  sessionVersion?: number;
  scope?: string;
  jti?: string;
  exp?: number;
}

export class AdminAuthorizationError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'AdminAuthorizationError';
    this.statusCode = statusCode;
  }
}

export const normalizeAdminUsername = (value: unknown) =>
  String(value || '').trim().toLowerCase().slice(0, 100);

export const isApprovedSuperAdmin = (username: unknown) =>
  SUPER_ADMIN_USERNAMES.includes(normalizeAdminUsername(username) as typeof SUPER_ADMIN_USERNAMES[number]);

const extractBearerToken = (authorization?: string) => {
  if (!authorization?.startsWith('Bearer ')) throw new AdminAuthorizationError('Unauthorized');
  const token = authorization.slice(7).trim();
  if (!token) throw new AdminAuthorizationError('Unauthorized');
  return token;
};

export async function verifyAdminRequest(
  authorization: string | undefined,
  supabase: SupabaseClient,
  allowedRoles: readonly string[] = ['Super Admin'],
  options: { allowTotpSetup?: boolean; pages?: readonly string[] } = {},
): Promise<AuthorizedAdmin> {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new AdminAuthorizationError('Server authentication is not configured', 500);

  let claims: AdminTokenClaims;
  try {
    claims = jwt.verify(extractBearerToken(authorization), secret, {
      algorithms: ['HS256'],
      issuer: 'TEDxAmman-admin',
      audience: 'TEDxAmman-admin-panel',
    }) as AdminTokenClaims;
  } catch (error) {
    if (error instanceof AdminAuthorizationError) throw error;
    throw new AdminAuthorizationError('Unauthorized');
  }

  const adminId = claims.id || claims.sub;
  if (!adminId || !claims.username || !claims.role || !Number.isInteger(claims.sessionVersion)) {
    throw new AdminAuthorizationError('Unauthorized');
  }

  const { data: user, error } = await supabase
    .from('admin_users')
    .select('id, username, role, status, session_version, totp_enabled, page_access, revoked_session_ids')
    .eq('id', adminId)
    .maybeSingle();

  if (error || !user || user.status !== 'active') throw new AdminAuthorizationError('Unauthorized');

  const username = normalizeAdminUsername(user.username);
  const role = String(user.role || '');
  if (username !== normalizeAdminUsername(claims.username) || role !== claims.role) {
    throw new AdminAuthorizationError('Unauthorized');
  }

  if (Number(user.session_version) !== Number(claims.sessionVersion)) {
    throw new AdminAuthorizationError('Session expired');
  }

  if (claims.jti && Object.hasOwn(user.revoked_session_ids ?? {}, claims.jti)) {
    throw new AdminAuthorizationError('Session expired');
  }

  const setupOnly = claims.scope === 'TOTP_SETUP';
  if (setupOnly && (user.totp_enabled || !options.allowTotpSetup)) {
    throw new AdminAuthorizationError('Two-factor authentication enrollment required', 403);
  }
  if (!user.totp_enabled && !setupOnly) {
    throw new AdminAuthorizationError('Two-factor authentication enrollment required', 403);
  }

  if (!allowedRoles.includes(role)) throw new AdminAuthorizationError('Forbidden', 403);
  if (role === 'Curation Team') {
    const membership = await supabase.rpc('curation_require_member', { p_admin: user.id });
    if (membership.error) throw new AdminAuthorizationError('Curation access is no longer active.', 403);
  }
  if (role === 'Super Admin' && !isApprovedSuperAdmin(username)) {
    throw new AdminAuthorizationError('Forbidden', 403);
  }

  const pageAccess = user.page_access == null ? null : Array.isArray(user.page_access) ? user.page_access.filter((p: unknown): p is string=>typeof p==='string') : [];
  if (options.pages && !options.pages.some(page=>canAccessAdminRoute(role,page,pageAccess))) throw new AdminAuthorizationError('This admin page is not assigned to your account.',403);

  return {
    pageAccess, setupOnly, sessionId: claims.jti, expiresAt: claims.exp,
    id: user.id,
    sub: user.id,
    username,
    role,
    sessionVersion: Number(user.session_version),
  };
}
