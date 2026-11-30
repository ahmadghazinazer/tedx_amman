import { schedule } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { pruneStudioUploads } from '../shared/role-studio-service';

// Invitation expiry is enforced at use time; preserve token records for audit.
export const handler = schedule('17 2 * * *', async () => {
  const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  const { error } = await db.from('public_rate_limits').delete()
    .lt('window_start', new Date(Date.now() - 2 * 86400_000).toISOString());
  if (error) throw new Error('Unable to prune expired abuse counters');
  await pruneStudioUploads(db);
  return { statusCode: 204 };
});
