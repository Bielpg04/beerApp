// delete-account (US-1402): deletes the calling user's photos and then the user (the database
// cascades). POST with the user's JWT → { deleted: true, files } or { error }.
import { createClient } from '@supabase/supabase-js';

import { deleteAccount } from '../_shared/account/delete.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const env = (...names: string[]) => names.map((n) => Deno.env.get(n)).find(Boolean) ?? '';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const url = env('SUPABASE_URL');
  const authorization = req.headers.get('Authorization') ?? '';
  const asUser = createClient(url, env('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: auth } = await asUser.auth.getUser(authorization.replace(/^Bearer\s+/i, ''));
  if (!auth.user) return json({ error: 'unauthorized' }, 401);

  const admin = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false },
  });

  try {
    const { files } = await deleteAccount(auth.user.id, {
      async list(bucket, prefix, offset, limit) {
        const { data, error } = await admin.storage.from(bucket).list(prefix, { offset, limit });
        if (error) throw error;
        // Folders come back without an id.
        return (data ?? []).map((entry) => ({ name: entry.name, isFolder: entry.id === null }));
      },
      async remove(bucket, paths) {
        const { error } = await admin.storage.from(bucket).remove(paths);
        if (error) throw error;
      },
      async deleteUser(userId) {
        const { error } = await admin.auth.admin.deleteUser(userId);
        if (error) throw error;
      },
    });
    return json({ deleted: true, files });
  } catch (error) {
    console.error('delete-account failed', error);
    return json({ error: 'unavailable' }, 500);
  }
});
