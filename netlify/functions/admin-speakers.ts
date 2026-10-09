import type { Handler, HandlerEvent } from '@netlify/functions';
import { publicSpeaker } from '../shared/public-speakers';
import { createClient } from '@supabase/supabase-js';
import { Buffer } from 'buffer';
import { randomUUID } from 'node:crypto';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest, type AuthorizedAdmin } from '../shared/admin-security';
import { trustedClientIp } from '../shared/public-request';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const SPEAKER_STATUSES = ['active', 'hidden', 'archived'] as const;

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

const requestContext = (event: HandlerEvent) => ({
  ip_address: trustedClientIp(event),
  user_agent: cleanText(event.headers['user-agent'] || '', 1000),
});

const writeAudit = async (
  event: HandlerEvent,
  admin: AuthorizedAdmin,
  action: string,
  entityId: string,
  oldValue: unknown,
  newValue: unknown,
  reason: string,
) => {
  const { error } = await supabase.from('audit_logs').insert({
    admin_id: admin.id,
    action,
    entity_type: 'SPEAKER',
    entity_id: entityId,
    old_value_json: oldValue || null,
    new_value_json: newValue || null,
    reason,
    ...requestContext(event),
  });
  if (error) {
    throw new RequestError('The speaker record changed, but its audit entry could not be saved. Reload the record before retrying.', 503);
  }
};

const getSpeaker = async (id: string) => {
  const { data, error } = await supabase.from('speakers').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new RequestError('Speaker not found.', 404);
  return data;
};

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event);
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };

  const authHeader = event.headers.authorization || event.headers.Authorization;

  try {
    // ─── 1. PUBLIC GET (or ADMIN GET) ──────────────────────────────────────────
    if (event.httpMethod === 'GET') {
      let isAdmin = false;
      if (authHeader) {
        try {
          await verifyAdminRequest(authHeader, supabase, ['Super Admin', 'Content Manager', 'Read-only Viewer'], { pages: ['/admin/speakers'] });
          isAdmin = true;
        } catch {
          isAdmin = false;
        }
      }

      const yearParam = event.queryStringParameters?.year ? parseInt(event.queryStringParameters.year, 10) : 2027;

      // Public pages only receive fields needed to render a speaker card or talk.
      // Ownership and audit metadata remain available to the authenticated admin view.
      const publicColumns = 'id,name,title,badge,description,edition_year,image_url,is_revealed,display_order,status,talk_title,talk_description,talk_language,talk_topic,talk_tags,video_url,website';
      let query = supabase.from('speakers').select(isAdmin ? '*' : publicColumns).order('display_order', { ascending: true }).order('created_at', { ascending: true });

      if (yearParam) {
        query = query.eq('edition_year', yearParam);
      }

      // If not logged in as admin, only return active speakers
      if (!isAdmin) {
        query = query.eq('status', 'active');
      }

      const { data, error } = await query.overrideTypes<Record<string, unknown>[], { merge: false }>();
      if (error) {
        // Table might not exist yet or empty — return empty list gracefully
        console.warn('[admin-speakers] GET query error:', error.message);
        return respond(200, { speakers: [] }, headers);
      }

      return respond(200, { speakers: isAdmin ? data || [] : (data || []).map(publicSpeaker), isAdmin }, headers);
    }

    // ─── ADMIN-ONLY OPERATIONS (POST, PUT, DELETE) ───────────────────────────
    const admin = await verifyAdminRequest(authHeader, supabase, ['Super Admin', 'Content Manager'], { pages: ['/admin/speakers'] });
    const body = parseBody(event);

    // ─── 2. POST (Create Speaker) ────────────────────────────────────────────
    if (event.httpMethod === 'POST') {
      const name = cleanText(body.name, 160);
      const title = cleanText(body.title, 300);
      const badge = cleanText(body.badge, 80) || 'Speaker';
      const description = String(body.description || '').trim().slice(0, 8000);
      const editionYear = Number(body.edition_year) || 2027;
      const isRevealed = body.is_revealed !== false;
      const status = (cleanText(body.status || 'active', 20) as typeof SPEAKER_STATUSES[number]);
      const displayOrder = Number(body.display_order) || 0;

      // Talk fields
      const talkTitle = cleanText(body.talk_title, 300) || null;
      const talkDescription = String(body.talk_description || '').trim().slice(0, 5000) || null;
      const talkLanguage = cleanText(body.talk_language || 'Arabic', 30);
      const talkTopic = cleanText(body.talk_topic, 100) || null;
      const talkTags = Array.isArray(body.talk_tags) ? body.talk_tags.map(t => cleanText(t, 50)).filter(Boolean) : [];
      const videoUrl = cleanText(body.video_url, 500) || null;
      const website = cleanText(body.website, 500) || null;

      if (!name || !title) throw new RequestError('Speaker name and professional title are required.');
      if (!SPEAKER_STATUSES.includes(status)) throw new RequestError('Invalid speaker status.');

      let imageUrl = cleanText(body.image_url, 1200);
      let storagePath = '';

      // Upload base64 image if provided
      if (body.imageBase64) {
        const matches = String(body.imageBase64).match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
        if (!matches) throw new RequestError('Invalid image data format.');
        const mimeType = matches[1].toLowerCase();
        const extension = ALLOWED_IMAGE_TYPES[mimeType];
        if (!extension) throw new RequestError('Speaker photos must be JPEG, PNG, or WebP.');

        const buffer = Buffer.from(matches[2], 'base64');
        if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
          throw new RequestError('Speaker photo must be under 6 MB.');
        }

        storagePath = `speakers/${editionYear}/${randomUUID()}.${extension}`;

        // Try speaker_photos bucket, fallback to team_photos
        let uploadBucket = 'speaker_photos';
        const { error: uploadError } = await supabase.storage.from(uploadBucket).upload(storagePath, buffer, {
          contentType: mimeType,
          cacheControl: '31536000',
          upsert: true,
        });

        if (uploadError) {
          uploadBucket = 'team_photos';
          const retry = await supabase.storage.from(uploadBucket).upload(storagePath, buffer, {
            contentType: mimeType,
            cacheControl: '31536000',
            upsert: true,
          });
          if (retry.error) throw retry.error;
        }

        imageUrl = `/${uploadBucket}/${storagePath}`;
      }

      if (!imageUrl) {
        throw new RequestError('A speaker photo is required.');
      }

      const newSpeaker = {
        name,
        title,
        badge,
        description: description || null,
        edition_year: editionYear,
        image_url: imageUrl,
        is_revealed: isRevealed,
        display_order: displayOrder,
        status,
        talk_title: talkTitle,
        talk_description: talkDescription,
        talk_language: talkLanguage,
        talk_topic: talkTopic,
        talk_tags: talkTags,
        video_url: videoUrl,
        website,
        created_by_admin_id: admin.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase.from('speakers').insert(newSpeaker).select().single();
      if (error) {
        if (storagePath) await supabase.storage.from('speaker_photos').remove([storagePath]);
        throw error;
      }

      await writeAudit(event, admin, 'CREATE_SPEAKER', data.id, null, data, `Created speaker record for ${name} (${editionYear})`);

      return respond(201, { speaker: data }, headers);
    }

    // ─── 3. PUT (Update / Reorder / Toggle Reveal) ───────────────────────────
    if (event.httpMethod === 'PUT') {
      const id = cleanText(body.id, 80);
      if (!id) throw new RequestError('Missing speaker ID.');
      const previous = await getSpeaker(id);

      // Action: Toggle Reveal Mode
      if (body.action === 'toggle_reveal') {
        const nextReveal = typeof body.is_revealed === 'boolean' ? body.is_revealed : !previous.is_revealed;
        const { data, error } = await supabase
          .from('speakers')
          .update({ is_revealed: nextReveal, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        await writeAudit(event, admin, 'SET_SPEAKER_REVEAL', id, previous, data, `Changed reveal status of ${previous.name} to ${nextReveal}`);
        return respond(200, { speaker: data }, headers);
      }

      // Action: Toggle Status (active/hidden/archived)
      if (body.action === 'set_status') {
        const nextStatus = cleanText(body.status, 20) as typeof SPEAKER_STATUSES[number];
        if (!SPEAKER_STATUSES.includes(nextStatus)) throw new RequestError('Invalid status.');
        const { data, error } = await supabase
          .from('speakers')
          .update({ status: nextStatus, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        await writeAudit(event, admin, 'SET_SPEAKER_STATUS', id, previous, data, `Changed status of ${previous.name} to ${nextStatus}`);
        return respond(200, { speaker: data }, headers);
      }

      // Action: Full Update Details
      const name = cleanText(body.name || previous.name, 160);
      const title = cleanText(body.title || previous.title, 300);
      const badge = cleanText(body.badge ?? previous.badge, 80);
      const description = body.description !== undefined ? String(body.description || '').trim().slice(0, 8000) : previous.description;
      const editionYear = Number(body.edition_year || previous.edition_year) || 2027;
      const isRevealed = typeof body.is_revealed === 'boolean' ? body.is_revealed : previous.is_revealed;
      const status = (cleanText(body.status || previous.status, 20) as typeof SPEAKER_STATUSES[number]);
      const displayOrder = body.display_order !== undefined ? Number(body.display_order) : previous.display_order;

      // Talk fields
      const talkTitle = body.talk_title !== undefined ? cleanText(body.talk_title, 300) || null : previous.talk_title;
      const talkDescription = body.talk_description !== undefined ? String(body.talk_description || '').trim().slice(0, 5000) || null : previous.talk_description;
      const talkLanguage = cleanText(body.talk_language || previous.talk_language || 'Arabic', 30);
      const talkTopic = body.talk_topic !== undefined ? cleanText(body.talk_topic, 100) || null : previous.talk_topic;
      const talkTags = Array.isArray(body.talk_tags) ? body.talk_tags.map(t => cleanText(t, 50)).filter(Boolean) : previous.talk_tags;
      const videoUrl = body.video_url !== undefined ? cleanText(body.video_url, 500) || null : previous.video_url;
      const website = body.website !== undefined ? cleanText(body.website, 500) || null : previous.website;

      let imageUrl = cleanText(body.image_url || previous.image_url, 1200);

      // Handle new image upload
      if (body.imageBase64) {
        const matches = String(body.imageBase64).match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
        if (!matches) throw new RequestError('Invalid image data format.');
        const mimeType = matches[1].toLowerCase();
        const extension = ALLOWED_IMAGE_TYPES[mimeType];
        if (!extension) throw new RequestError('Speaker photos must be JPEG, PNG, or WebP.');

        const buffer = Buffer.from(matches[2], 'base64');
        if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new RequestError('Speaker photo must be under 6 MB.');

        const storagePath = `speakers/${editionYear}/${randomUUID()}.${extension}`;
        let uploadBucket = 'speaker_photos';

        const { error: uploadError } = await supabase.storage.from(uploadBucket).upload(storagePath, buffer, {
          contentType: mimeType,
          cacheControl: '31536000',
          upsert: true,
        });

        if (uploadError) {
          uploadBucket = 'team_photos';
          const retry = await supabase.storage.from(uploadBucket).upload(storagePath, buffer, {
            contentType: mimeType,
            cacheControl: '31536000',
            upsert: true,
          });
          if (retry.error) throw retry.error;
        }

        imageUrl = `/${uploadBucket}/${storagePath}`;
      }

      const updates = {
        name,
        title,
        badge,
        description,
        edition_year: editionYear,
        image_url: imageUrl,
        is_revealed: isRevealed,
        display_order: displayOrder,
        status,
        talk_title: talkTitle,
        talk_description: talkDescription,
        talk_language: talkLanguage,
        talk_topic: talkTopic,
        talk_tags: talkTags,
        video_url: videoUrl,
        website,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase.from('speakers').update(updates).eq('id', id).select().single();
      if (error) throw error;

      await writeAudit(event, admin, 'UPDATE_SPEAKER', id, previous, data, `Updated speaker profile for ${name}`);
      return respond(200, { speaker: data }, headers);
    }

    // ─── 4. DELETE (Remove Speaker) ──────────────────────────────────────────
    if (event.httpMethod === 'DELETE') {
      const id = cleanText(body.id || event.queryStringParameters?.id, 80);
      if (!id) throw new RequestError('Missing speaker ID.');
      const previous = await getSpeaker(id);

      const { error } = await supabase.from('speakers').delete().eq('id', id);
      if (error) throw error;

      // Clean up storage if stored in Supabase
      if (previous.image_url?.startsWith('/speaker_photos/')) {
        const path = previous.image_url.replace('/speaker_photos/', '');
        await supabase.storage.from('speaker_photos').remove([path]);
      } else if (previous.image_url?.startsWith('/team_photos/')) {
        const path = previous.image_url.replace('/team_photos/', '');
        await supabase.storage.from('team_photos').remove([path]);
      }

      await writeAudit(event, admin, 'DELETE_SPEAKER', id, previous, null, `Deleted speaker record ${previous.name}`);
      return respond(200, { success: true, message: `Deleted ${previous.name}` }, headers);
    }

    return respond(405, { error: 'Method Not Allowed' }, headers);
  } catch (error: any) {
    if (error instanceof AdminAuthorizationError) {
      return respond(error.statusCode, { error: error.message }, headers);
    }
    if (error instanceof RequestError) {
      return respond(error.statusCode, { error: error.message }, headers);
    }
    console.error('[admin-speakers] Unhandled error:', error);
    return respond(500, { error: error?.message || 'Server error processing speaker request.' }, headers);
  }
};
