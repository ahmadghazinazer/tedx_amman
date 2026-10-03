import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { verifyUnsubscribeToken } from '../shared/newsletter-preferences';
import { escapeHtml } from '../shared/public-request';

export const handler: Handler = async event => {
  const headers = {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
  const page = (statusCode:number,message:string,form='') => ({statusCode,headers,body:`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TEDxAmman newsletter preferences</title><body style="margin:0;background:#f3f3f3;font:16px/1.6 Arial;color:#222;padding:24px"><main style="max-width:520px;background:white;border-top:4px solid #e62b1e;padding:28px;margin:40px auto"><h1><span style="color:#e62b1e">TEDx</span>Amman</h1><p>${escapeHtml(message)}</p>${form}<p><a href="https://tedxamman.org/" style="color:#b92016">Return to TEDxAmman</a></p></main></body></html>`});
  if (!['GET','POST'].includes(event.httpMethod)) return page(405,'This request method is not supported.');
  try {
    const token = event.queryStringParameters?.token || '';
    const id = verifyUnsubscribeToken(token);
    if (!id) return page(400,'This preferences link is invalid or has expired. Please contact the TEDxAmman team through our website.');
    // Link-scanning software must not unsubscribe someone by visiting a GET URL.
    if (event.httpMethod === 'GET') return page(200,'Would you like to stop receiving TEDxAmman newsletter updates?',`<form method="post" action="?token=${encodeURIComponent(token)}"><button type="submit" style="border:0;border-radius:4px;background:#e62b1e;color:white;padding:12px 20px;font-size:16px;cursor:pointer">Unsubscribe from the newsletter</button></form>`);
    const db=createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',process.env.SUPABASE_SERVICE_ROLE_KEY || '');
    const {error}=await db.from('newsletter_subscribers').update({status:'unsubscribed'}).eq('id',id);
    if (error) throw error;
    return page(200,'You have been unsubscribed from the TEDxAmman newsletter.');
  } catch { return page(503,'We could not update your preferences. Please try again later.'); }
};
