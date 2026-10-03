let pending: { signature: string; key: string } | null = null;

/** Retain an ambiguous request across retries and reloads, without storing message text. */
export async function broadcastRequestKey(subject: string,message: string,audience: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({subject,message,audience})));
  const signature = Array.from(new Uint8Array(hash),byte => byte.toString(16).padStart(2,'0')).join('');
  try { pending = JSON.parse(sessionStorage.getItem('tedx-pending-broadcast') || 'null'); } catch { /* Memory fallback. */ }
  if (pending?.signature !== signature) pending = {signature,key:crypto.randomUUID()};
  try { sessionStorage.setItem('tedx-pending-broadcast',JSON.stringify(pending)); } catch { /* Memory fallback. */ }
  return pending.key;
}
export function completeBroadcastRequest() {
  pending = null;
  try { sessionStorage.removeItem('tedx-pending-broadcast'); } catch { /* Storage may be unavailable. */ }
}
