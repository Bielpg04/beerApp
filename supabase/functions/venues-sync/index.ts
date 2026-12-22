// venues-sync (US-701): fills the venues of the area a user is looking at from OpenStreetMap.
// POST { west, south, east, north } with the user's JWT → { synced, skipped, error? }.
// Cells (geohash 5) synced in the last 30 days are skipped; 20 calls per user and hour.
import { createClient } from '@supabase/supabase-js';

import type { Bounds } from '../_shared/venues/geo.ts';
import { OVERPASS_URL, syncVenues, type OverpassResponse } from '../_shared/venues/sync.ts';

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

const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

async function fetchOverpass(query: string): Promise<OverpassResponse> {
  const response = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'BeerApp venues-sync' },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`overpass ${response.status}`);
  return (await response.json()) as OverpassResponse;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const url = env('SUPABASE_URL');
  const authorization = req.headers.get('Authorization') ?? '';
  const asUser = createClient(url, env('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const asService = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false },
  });

  const { data: auth } = await asUser.auth.getUser(authorization.replace(/^Bearer\s+/i, ''));
  if (!auth.user) return json({ error: 'unauthorized' }, 401);

  let bounds: Bounds;
  try {
    const body = await req.json();
    if (![body.west, body.south, body.east, body.north].every(isNumber))
      return json({ error: 'invalid' }, 400);
    bounds = { west: body.west, south: body.south, east: body.east, north: body.north };
  } catch {
    return json({ error: 'invalid' }, 400);
  }

  const { data: allowed, error: limitError } = await asService.rpc('venue_sync_register', {
    uid: auth.user.id,
  });
  if (limitError) return json({ synced: 0, skipped: 0, error: 'unavailable' });
  if (allowed !== true) return json({ synced: 0, skipped: 0, error: 'rate_limited' });

  try {
    return json(
      await syncVenues(bounds, {
        async cellsToSync(cells) {
          const { data, error } = await asService.rpc('venue_tiles_to_sync', { cells });
          if (error) throw error;
          return (data ?? []) as string[];
        },
        fetchOverpass,
        async upsert(venues, cells) {
          const { error } = await asService.rpc('venues_upsert', { rows: venues, cells });
          if (error) throw error;
        },
      }),
    );
  } catch (error) {
    console.error('venues-sync failed', error);
    return json({ synced: 0, skipped: 0, error: 'unavailable' });
  }
});
