import type { Handler, HandlerEvent } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { Buffer } from 'buffer';
import { randomUUID } from 'node:crypto';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest, type AuthorizedAdmin } from '../shared/admin-security';
import { trustedClientIp } from '../shared/public-request';
import { publicTeamLinks } from '../../src/utils/public-team';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const TEAM_STATUSES = ['active', 'hidden', 'suspended'] as const;

class RequestError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const respond = (statusCode: number, body: unknown, headers: Record<string, string>) => ({
  statusCode,
  headers,
  body: JSON.stringify(body),
});

const cleanText = (value: unknown, maxLength: number) =>
  String(value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);

const parseBody = (event: HandlerEvent): Record<string, unknown> => {
  try {
    const parsed = JSON.parse(event.body || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed as Record<string, unknown>;
  } catch {
    throw new RequestError('Invalid JSON request body.');
  }
};

const parseTier = (value: unknown): number => {
  const tier = Number(value);
  if (!Number.isInteger(tier) || tier < 0 || tier > 10) throw new RequestError('Hierarchy tier must be an integer between 0 and 10.');
  return tier;
};

const cleanLinks = (value: unknown) => {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 15).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const icon = cleanText(item.icon, 30).toLowerCase();
    const href = cleanText(item.href, 1000);
    if (!icon || !href) return [];
    if (icon === 'reports_to' || icon === 'department' || icon === 'tier_title') {
      return [{ icon, href }];
    }
    try {
      const url = icon === 'mail' ? new URL(href.startsWith('mailto:') ? href : `mailto:${href}`) : new URL(href);
      if (!['https:', 'mailto:'].includes(url.protocol)) return [];
      return [{ icon, href: url.toString() }];
    } catch {
      return [];
    }
  });
};

const requestContext = (event: HandlerEvent) => ({
  ip_address: trustedClientIp(event),
  user_agent: cleanText(event.headers['user-agent'] || '', 1000),
});

const mutateTeamMember = async (
  event: HandlerEvent, admin: AuthorizedAdmin, action: string, id: string | null,
  fields: Record<string, unknown>, expected: string | null, uploadedPath?: string,
) => {
  const context = requestContext(event);
  const { data, error } = await supabase.rpc('admin_mutate_team_member', {
    p_admin: admin.id, p_action: action, p_id: id, p_fields: fields,
    p_expected: expected, p_ip: context.ip_address, p_agent: context.user_agent,
  });
  if (!error) return data;
  // A PostgreSQL error confirms rollback. A lost transport response can follow a commit.
  if (uploadedPath && /^[A-Z0-9]{5}$/.test(error.code)) {
    const { error: cleanupError } = await supabase.storage.from('team_photos').remove([uploadedPath]);
    if (cleanupError) console.error('Unused team portrait requires cleanup.');
  }
  if (error.code === '40001') throw new RequestError('This member changed. Refresh the registry and reopen the latest profile before editing.', 409);
  if (error.code === 'P0002') throw new RequestError('Team member not found.', 404);
  if (error.code === '42501') throw new RequestError('This registry change is not permitted.', 403);
  if (['22023', '22P02', '23514', '23503', '23502'].includes(error.code)) {
    throw new RequestError('Check the member details and reporting relationship before saving.');
  }
  throw new RequestError('Unable to confirm the team change. Refresh the registry before retrying.', 503);
};

const getMember = async (id: string) => {
  const { data, error } = await supabase.from('team_members').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new RequestError('Team member not found.', 404);
  return data;
};

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event);
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };

  const authHeader = event.headers.authorization || event.headers.Authorization;

  try {
    if (event.httpMethod === 'GET') {
      let isAdmin = false;
      if (authHeader) {
        try {
          await verifyAdminRequest(authHeader, supabase, ['Super Admin', 'Content Manager', 'Read-only Viewer'], { pages: ['/admin/team-registry'] });
          isAdmin = true;
        } catch {
          isAdmin = false;
        }
      }

      // Public pages never need internal ownership, timestamps, or moderation metadata.
      // Keep the full projection available only to an authenticated admin dashboard.
      const publicColumns = 'id,name,role,tier,image_url,bio,links,reports_to_id,tier_title,department';
      let query = supabase
        .from('team_members')
        .select(isAdmin ? '*' : publicColumns)
        .order('tier', { ascending: true })
        .order('created_at', { ascending: true });

      if (!isAdmin) {
        query = query.eq('status', 'active');
      }

      const primaryResult = await query;
      let data = primaryResult.data as Array<Record<string, any>> | null;
      let error = primaryResult.error;
      if (!isAdmin && error?.code === '42703') {
        // Keep the public team page available while the hierarchy migration is
        // being rolled out. Legacy hierarchy values are reconstructed below
        // from the existing links JSON.
        const fallback = await supabase
          .from('team_members')
          .select('id,name,role,tier,image_url,bio,links')
          .eq('status', 'active')
          .order('tier', { ascending: true })
          .order('created_at', { ascending: true });
        data = fallback.data as Array<Record<string, any>> | null;
        error = fallback.error;
      }
      if (error) throw error;

      const normalized = (data || []).map((m: any) => {
        const links = Array.isArray(m.links) ? m.links : [];
        const reportsToFromLinks = links.find((l: any) => l.icon === 'reports_to')?.href;
        const tierTitleFromLinks = links.find((l: any) => l.icon === 'tier_title')?.href;
        const deptFromLinks = links.find((l: any) => l.icon === 'department')?.href;
        return {
          ...m,
          links: isAdmin ? m.links : publicTeamLinks({ name: String(m.name || ''), links }),
          reports_to_id: m.reports_to_id || reportsToFromLinks || null,
          tier_title: m.tier_title || tierTitleFromLinks || null,
          department: m.department || deptFromLinks || null,
        };
      });

      return respond(200, { team: normalized, isAdmin }, headers);
    }

    const admin = await verifyAdminRequest(
      authHeader,
      supabase,
      ['Super Admin', 'Content Manager'], { pages: ['/admin/team-registry'] });

    const body = parseBody(event);
    if (body.tedProfile !== undefined && body.tedProfile !== '') {
      const allowed = publicTeamLinks({ name: '', links: [{ icon: 'ted', href: body.tedProfile }] });
      if (!allowed.length) throw new RequestError('Use a public TED profile URL such as https://www.ted.com/profiles/123456.');
    }

    if (event.httpMethod === 'POST') {
      const name = cleanText(body.name, 160);
      const role = cleanText(body.role, 200);
      const tier = parseTier(body.tier);
      const status = cleanText(body.status || 'active', 20) as typeof TEAM_STATUSES[number];
      if (!name || !role) throw new RequestError('Name and public role are required.');
      if (!TEAM_STATUSES.includes(status)) throw new RequestError('Invalid team member status.');
      if (tier === 0 && admin.role !== 'Super Admin') throw new RequestError('Only a Super Admin may create a founder record.', 403);

      let imageUrl = cleanText(body.image_url, 1200);
      let storagePath = '';

      if (body.imageBase64) {
        const matches = String(body.imageBase64).match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
        if (!matches) throw new RequestError('Invalid image data.');
        const mimeType = matches[1].toLowerCase();
        const extension = ALLOWED_IMAGE_TYPES[mimeType];
        if (!extension) throw new RequestError('Team photos must be JPEG, PNG, or WebP.');

        const buffer = Buffer.from(matches[2], 'base64');
        if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new RequestError('Team photos must be no larger than 5 MB.');

        storagePath = `organizers/${randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('team_photos').upload(storagePath, buffer, {
          contentType: mimeType,
          cacheControl: '31536000',
          upsert: false,
        });
        if (uploadError) throw uploadError;
        imageUrl = `/team_photos/${storagePath}`;
      }

      const reportsToId = cleanText(body.reports_to_id, 80) || null;
      const tierTitle = cleanText(body.tier_title, 100) || null;
      const department = cleanText(body.department, 100) || null;

      const newMember: Record<string, unknown> = {
        name,
        role,
        tier,
        image_url: imageUrl,
        status,
        bio: cleanText(body.bio, 5000) || null,
        links: cleanLinks(body.links),
        created_by_admin_id: admin.id,
      };

      if (reportsToId) newMember.reports_to_id = reportsToId;
      if (tierTitle) newMember.tier_title = tierTitle;
      if (department) newMember.department = department;

      const data = await mutateTeamMember(event, admin, 'create', null, newMember, null, storagePath);
      return respond(201, { member: data }, headers);
    }

    if (event.httpMethod === 'PUT') {
      const id = cleanText(body.id, 80);
      if (!id) throw new RequestError('Missing team member ID.');
      const previous = await getMember(id);

      const expected = cleanText(body.expectedUpdatedAt || previous.updated_at, 64);
      if (!Number.isFinite(Date.parse(expected))) throw new RequestError('Invalid registry version.');
      if (body.action === 'set_status') {
        const status = cleanText(body.status, 20) as typeof TEAM_STATUSES[number];
        if (!TEAM_STATUSES.includes(status)) throw new RequestError('Invalid team member status.');
        if (Number(previous.tier) === 0 && admin.role !== 'Super Admin') throw new RequestError('Only a Super Admin may change a founder record.', 403);

        const data = await mutateTeamMember(event, admin, 'set_status', id, { status }, expected);
        return respond(200, { member: data }, headers);
      }

      if (body.action === 'update_hierarchy') {
        const tier = parseTier(body.tier);
        const role = cleanText(body.role, 200);
        const reportsToId = body.reports_to_id !== undefined ? cleanText(body.reports_to_id, 80) || null : undefined;
        const tierTitle = body.tier_title !== undefined ? cleanText(body.tier_title, 100) || null : undefined;
        const department = body.department !== undefined ? cleanText(body.department, 100) || null : undefined;

        if (!role) throw new RequestError('A public role title is required.');
        if ((tier === 0 || Number(previous.tier) === 0) && admin.role !== 'Super Admin') {
          throw new RequestError('Only a Super Admin may change a founder record.', 403);
        }

        const hierarchyUpdates: Record<string, unknown> = { tier, role, updated_at: new Date().toISOString() };
        if (reportsToId !== undefined) hierarchyUpdates.reports_to_id = reportsToId;
        if (tierTitle !== undefined) hierarchyUpdates.tier_title = tierTitle;
        if (department !== undefined) hierarchyUpdates.department = department;

        const data = await mutateTeamMember(event, admin, 'update_hierarchy', id, hierarchyUpdates, expected);
        return respond(200, { member: data }, headers);
      }

      // Full Edit / Update Details Action
      if (body.action === 'update_details' || body.action === 'edit' || !body.action) {
        const name = cleanText(body.name || previous.name, 160);
        const role = cleanText(body.role || previous.role, 200);
        const tier = body.tier !== undefined ? parseTier(body.tier) : previous.tier;
        const status = (cleanText(body.status || previous.status, 20) as typeof TEAM_STATUSES[number]);
        const bio = body.bio !== undefined ? cleanText(body.bio, 5000) || null : previous.bio;
        const links = body.links !== undefined ? cleanLinks(body.links) : previous.links;
        // Older registry editors omitted TED links entirely. Only an explicit edit may clear one.
        if (body.links !== undefined && !Object.hasOwn(body, 'tedProfile') &&
            !links.some((link: {icon: string}) => link.icon === 'ted') && Array.isArray(previous.links)) {
          links.push(...previous.links.filter((link: {icon?: string} | null) => link?.icon === 'ted'));
        }
        const reportsToId = body.reports_to_id !== undefined ? cleanText(body.reports_to_id, 80) || null : previous.reports_to_id;
        const tierTitle = body.tier_title !== undefined ? cleanText(body.tier_title, 100) || null : previous.tier_title;
        const department = body.department !== undefined ? cleanText(body.department, 100) || null : previous.department;

        if (!name || !role) throw new RequestError('Name and public role are required.');
        if (!TEAM_STATUSES.includes(status)) throw new RequestError('Invalid team member status.');
        if ((tier === 0 || Number(previous.tier) === 0) && admin.role !== 'Super Admin') {
          throw new RequestError('Only a Super Admin may modify a founder record.', 403);
        }

        let imageUrl = cleanText(body.image_url || previous.image_url, 1200);
        let uploadedPath: string | undefined;

        if (body.imageBase64) {
          const matches = String(body.imageBase64).match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
          if (!matches) throw new RequestError('Invalid image data.');
          const mimeType = matches[1].toLowerCase();
          const extension = ALLOWED_IMAGE_TYPES[mimeType];
          if (!extension) throw new RequestError('Team photos must be JPEG, PNG, or WebP.');

          const buffer = Buffer.from(matches[2], 'base64');
          if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new RequestError('Team photos must be under 5 MB.');

          const storagePath = `organizers/${randomUUID()}.${extension}`;
          const { error: uploadError } = await supabase.storage.from('team_photos').upload(storagePath, buffer, {
            contentType: mimeType,
            cacheControl: '31536000',
            upsert: true,
          });
          if (uploadError) throw uploadError;
          uploadedPath = storagePath;
          imageUrl = `/team_photos/${storagePath}`;
        }

        const updates: Record<string, unknown> = {
          name,
          role,
          tier,
          status,
          bio,
          links,
          image_url: imageUrl,
          reports_to_id: reportsToId,
          tier_title: tierTitle,
          department,
          updated_at: new Date().toISOString(),
        };

        const data = await mutateTeamMember(event, admin, 'update_details', id, updates, expected, uploadedPath);
        return respond(200, { member: data }, headers);
      }

      throw new RequestError('Invalid team update action.');
    }

    if (event.httpMethod === 'DELETE') {
      const id = cleanText(body.id, 80);
      if (!id) throw new RequestError('Missing team member ID.');
      const previous = await getMember(id);
      if (Number(previous.tier) === 0) throw new RequestError('Founder records are protected from permanent deletion.', 403);

      const expected = cleanText(body.expectedUpdatedAt || previous.updated_at, 64);
      if (!Number.isFinite(Date.parse(expected))) throw new RequestError('Invalid registry version.');
      await mutateTeamMember(event, admin, 'delete', id, {}, expected);

      let storageRemoved = false;
      if (String(previous.image_url || '').startsWith('/team_photos/')) {
        const storagePath = String(previous.image_url).replace('/team_photos/', '');
        const { error: storageError } = await supabase.storage.from('team_photos').remove([storagePath]);
        storageRemoved = !storageError;
        if (storageError) console.error('Team photo cleanup failed:', storageError.message);
      }

      return respond(200, { success: true, storageRemoved }, headers);
    }

    return respond(405, { error: 'Method not allowed' }, headers);
  } catch (error: unknown) {
    console.error('Admin team error:', error);
    const statusCode = error instanceof AdminAuthorizationError || error instanceof RequestError ? error.statusCode : 500;
    const message = statusCode >= 500 && !(error instanceof RequestError)
      ? 'Unable to complete the team request.'
      : error instanceof Error ? error.message : 'Unable to complete the team request.';
    return respond(statusCode, { error: message }, headers);
  }
};
