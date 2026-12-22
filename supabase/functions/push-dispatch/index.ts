// push-dispatch (US-1302): sends the push for a new notification. Called by a Database Webhook on
// inserts into public.notifications, with the header x-push-secret = PUSH_WEBHOOK_SECRET.
// Body: { type: 'INSERT', table: 'notifications', record } → { sent }.
import { createClient } from '@supabase/supabase-js';

import {
  dispatchPush,
  type ExpoMessage,
  type ExpoTicket,
  type NotificationRecord,
  type PushTarget,
} from '../_shared/push/messages.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const env = (...names: string[]) => names.map((n) => Deno.env.get(n)).find(Boolean) ?? '';

async function sendToExpo(messages: ExpoMessage[]): Promise<ExpoTicket[]> {
  const tickets: ExpoTicket[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages.slice(i, i + 100)),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`expo ${response.status}`);
    const { data } = (await response.json()) as { data: ExpoTicket[] };
    tickets.push(...data);
  }
  return tickets;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const secret = env('PUSH_WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-push-secret') !== secret) return json({ error: 'unauthorized' }, 401);

  let record: NotificationRecord;
  try {
    const body = await req.json();
    if (body.table !== 'notifications' || body.type !== 'INSERT' || !body.record?.user_id)
      return json({ sent: 0 });
    record = body.record as NotificationRecord;
  } catch {
    return json({ error: 'invalid' }, 400);
  }

  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false },
  });

  try {
    return json(
      await dispatchPush(record, {
        async targets(userId, type) {
          const { data, error } = await db.rpc('push_targets', { user_id: userId, type });
          if (error) throw error;
          return (data ?? []) as PushTarget[];
        },
        async names(r) {
          const [actor, post, achievement] = await Promise.all([
            r.actor_id
              ? db.from('profiles').select('display_name, username').eq('id', r.actor_id).maybeSingle()
              : null,
            r.post_id ? db.from('posts').select('beers(name)').eq('id', r.post_id).maybeSingle() : null,
            r.achievement_code
              ? db.from('achievements').select('icon').eq('code', r.achievement_code).maybeSingle()
              : null,
          ]);
          const profile = actor?.data as { display_name?: string; username?: string } | null;
          const beer = (post?.data as { beers?: { name?: string } } | null)?.beers;
          return {
            actor: profile?.display_name || profile?.username,
            beer: beer?.name,
            icon: (achievement?.data as { icon?: string } | null)?.icon,
          };
        },
        send: sendToExpo,
        async forget(tokens) {
          await db.rpc('forget_push_tokens', { tokens });
        },
      }),
    );
  } catch (error) {
    console.error('push-dispatch failed', error);
    return json({ sent: 0, error: 'unavailable' });
  }
});
