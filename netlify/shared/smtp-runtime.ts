// Shared server-only SMTP runtime module. This file is not a public Netlify endpoint.
import crypto from 'crypto';
import nodemailer, { type Transporter } from 'nodemailer';
import { createClient } from '@supabase/supabase-js';
import { prepareEmailPresentation } from './email-presentation';


export class SmtpConfigurationError extends Error {
  readonly code = 'SMTP_CONFIGURATION';
}

export interface SmtpRuntimeConfig {
  profileId?: string;
  profileName: string;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromName: string;
  source: 'database' | 'environment';
}

interface CachedRuntime {
  config: SmtpRuntimeConfig;
  transporter: Transporter;

}

let cachedRuntime: CachedRuntime | null = null;

const getEncryptionKey = () => {
  const raw = process.env.SMTP_CONFIG_ENCRYPTION_KEY || '';
  if (/^[a-f0-9]{64}$/i.test(raw)) return Buffer.from(raw, 'hex');
  try {
    const decoded = Buffer.from(raw, 'base64');
    return decoded.length === 32 ? decoded : null;
  } catch {
    return null;
  }
};

export const encryptSmtpPassword = (password: string) => {
  const key = getEncryptionKey();
  if (!key) throw new Error('SMTP_CONFIG_ENCRYPTION_KEY must be a 32-byte hex or base64 secret');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
  return {
    encryptedPassword: encrypted.toString('base64'),
    encryptionIv: iv.toString('base64'),
    encryptionTag: cipher.getAuthTag().toString('base64'),
  };
};

export const decryptSmtpPassword = (encryptedPassword: string, encryptionIv: string, encryptionTag: string) => {
  const key = getEncryptionKey();
  if (!key) throw new Error('SMTP profile encryption key is unavailable');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(encryptionIv, 'base64'));
  decipher.setAuthTag(Buffer.from(encryptionTag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedPassword, 'base64')),
    decipher.final(),
  ]).toString('utf8');
};

export const createSecureTransporter = (config: Pick<SmtpRuntimeConfig, 'host' | 'port' | 'secure' | 'username' | 'password'>, timeoutMs?: number) => {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure,
    auth: { user: config.username, pass: config.password },
    disableFileAccess: true,
    disableUrlAccess: true,
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true, servername: config.host },
    connectionTimeout: timeoutMs || 10_000,
    greetingTimeout: timeoutMs || 10_000,
    socketTimeout: timeoutMs || 30_000,
    dnsTimeout: timeoutMs || 10_000,
  });
  // The compile hook also covers sponsorship and system-alert send paths.
  transporter.use('compile', (mail, done) => {
    try {
      if (typeof mail.data.html === 'string') {
        const presentation = prepareEmailPresentation(mail.data.html, mail.data.subject || 'TEDxAmman');
        mail.data.html = presentation.html;
        if (!mail.data.text) mail.data.text = presentation.text;
      }
      // Legacy callers may still pass the environment sender. The authenticated
      // mailbox is the authority for every send, including raw sponsorship mail.
      const originalFrom = mail.data.from;
      const name = originalFrom && typeof originalFrom === 'object' && !Array.isArray(originalFrom) ? originalFrom.name
        : typeof originalFrom === 'string' && originalFrom.includes('<')
          ? originalFrom.slice(0, originalFrom.indexOf('<')).trim().replace(/^"|"$/g, '')
          : 'TEDxAmman';
      mail.data.from = { name: name || 'TEDxAmman', address: config.username };
      if (!mail.data.replyTo) mail.data.replyTo = config.username;
      done();
    } catch (error) { done(error instanceof Error ? error : new Error('Unable to prepare email')); }
  });
  return transporter;
};

const environmentConfig = (): SmtpRuntimeConfig => {
  const password = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!password) throw new SmtpConfigurationError('No active SMTP profile or environment password is configured.');
  return {
    profileName: 'Netlify Environment Default',
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number.parseInt(process.env.SMTP_PORT || '465', 10),
    secure: Number.parseInt(process.env.SMTP_PORT || '465', 10) === 465,
    username: process.env.SMTP_USER || 'a.alnazer@TEDxAmman.org',
    password,
    fromName: 'TEDxAmman',
    source: 'environment',
  };
};

export const loadDatabaseConfig = async (): Promise<SmtpRuntimeConfig | null> => {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url && !serviceKey) return null;
  if (!url || !serviceKey) throw new SmtpConfigurationError('SMTP profile storage is not configured completely.');
  const supabase = createClient(url, serviceKey, { global: { fetch: (input,init) => fetch(input,{ ...init,signal: AbortSignal.timeout(5000) }) } });
  const { data, error } = await supabase.from('smtp_profiles').select('id,profile_name,host,port,secure,username,encrypted_password,encryption_iv,encryption_tag,from_name').eq('status', 'active').maybeSingle();
  if (error) throw new SmtpConfigurationError('Unable to read the active SMTP profile. Email delivery is paused.');
  if (!data) return null;
  return {
    profileId: data.id,
    profileName: data.profile_name,
    host: data.host,
    port: Number(data.port),
    secure: Boolean(data.secure),
    username: data.username,
    password: decryptSmtpPassword(data.encrypted_password, data.encryption_iv, data.encryption_tag).replace(/\s+/g, ''),
    fromName: data.from_name || 'TEDxAmman',
    source: 'database',
  };
};

/** Resolve the active profile for each delivery, including on warm Netlify instances.
 * Reuse a transporter only after confirming its credentials are still current.
 * Database/decryption failures must never silently select an older env password.
 */
export const getRuntimeSmtp = async () => {
  let config: SmtpRuntimeConfig;
  try { config = await loadDatabaseConfig() || environmentConfig(); }
  catch { throw new SmtpConfigurationError('Unable to read or decrypt the active SMTP profile. Check SMTP Profiles and server configuration.'); }
  if (cachedRuntime && JSON.stringify(cachedRuntime.config) === JSON.stringify(config)) return cachedRuntime;
  // SMTP is not pooled. In-flight sends finish on their own transport; closing it
  // here could interrupt another concurrent job during a credential rotation.
  cachedRuntime = { config, transporter: createSecureTransporter(config) };
  return cachedRuntime;
};

export const invalidateSmtpRuntime = () => {
  cachedRuntime = null;
};

/** Authenticate without sending a message; bounded for announcement preflight. */
export async function verifyRuntimeSmtp() {
  const runtime = await getRuntimeSmtp();
  const transporter = createSecureTransporter(runtime.config, 4000);
  try { await transporter.verify(); }
  finally { transporter.close(); }
}
