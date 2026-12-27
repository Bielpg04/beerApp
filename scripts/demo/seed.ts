/**
 * Demo account with friends, posts, comments and achievements. For the store screenshots and for
 * App Review, which can't read the emailed sign-in code (docs/RELEASING.md).
 *
 *   DEMO_PASSWORD=… node scripts/demo/seed.ts              # local Supabase
 *   DEMO_API_URL=… DEMO_SECRET_KEY=… DEMO_DB_URL=… DEMO_PASSWORD=… node scripts/demo/seed.ts
 *
 * Running it again replaces the demo users (only those: see DEMO_USERS) and everything of theirs.
 * Only the first user gets a password; the friends can't sign in. Needs the beer catalog, and
 * uses the bars already synced around DEMO_LAT / DEMO_LNG (none → posts without a bar).
 */
import { readFile } from 'node:fs/promises';

import postgres from 'postgres';

import { DEMO_LINES, DEMO_USERS, demoPosts, drunkAt, type DemoLanguage } from './data.ts';

const env = (name: string, fallback?: string): string => {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing ${name}`);
  return value;
};

const apiUrl = env('DEMO_API_URL', 'http://127.0.0.1:54321');
const secretKey = env('DEMO_SECRET_KEY');
const password = env('DEMO_PASSWORD');
const language = env('DEMO_LANGUAGE', 'ca') as DemoLanguage;
const lat = Number(env('DEMO_LAT', '41.3925'));
const lng = Number(env('DEMO_LNG', '2.1640'));
const sql = postgres(env('DEMO_DB_URL', 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'), {
  max: 1,
  onnotice: () => {},
});

const lines = DEMO_LINES[language];
if (!lines) throw new Error(`DEMO_LANGUAGE must be one of ${Object.keys(DEMO_LINES).join(', ')}`);

async function api(path: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(apiUrl + path, {
    ...init,
    headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}`, ...init.headers },
  });
  if (!response.ok) throw new Error(`${init.method} ${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

const admin = (method: string, path: string, body?: unknown) =>
  api(`/auth/v1/admin${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

const upload = (path: string, body: Uint8Array<ArrayBuffer>) =>
  api(`/storage/v1/object/post-photos/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg' },
    body,
  });

async function removeOldUsers() {
  const old = await sql<{ id: string }[]>`
    select id from auth.users where email in ${sql(DEMO_USERS.map((u) => u.email))}`;
  for (const { id } of old) {
    const files = (await api('/storage/v1/object/list/post-photos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: `${id}/`, limit: 1000 }),
    })) as { name: string }[];
    if (files.length > 0) {
      await api('/storage/v1/object/post-photos', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefixes: files.map((f) => `${id}/${f.name}`) }),
      });
    }
    await admin('DELETE', `/users/${id}`);
  }
}

async function createUsers(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const [i, user] of DEMO_USERS.entries()) {
    const { id } = (await admin('POST', '/users', { email: user.email, email_confirm: true })) as {
      id: string;
    };
    // A second call: confirming the address drops any password set before (clear_unproven_password).
    if (i === 0) await admin('PUT', `/users/${id}`, { password });
    await sql`
      update public.profiles
      set username = ${user.username}, display_name = ${user.name}, bio = ${lines.bios[i] ?? null},
          birthdate = '1994-05-12', country = 'ES', is_private = ${i !== 0}, onboarded_at = now()
      where id = ${id}`;
    ids.set(user.username, id);
  }
  return ids;
}

try {
  await removeOldUsers();
  const users = await createUsers();
  const me = users.get(DEMO_USERS[0]!.username)!;
  const friends = [...users.values()].slice(1);

  for (const friend of friends) {
    const [low, high] = [me, friend].sort();
    await sql`
      insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
      values (${low!}, ${high!}, ${friend}, 'accepted', now())`;
  }

  const bars = await sql<{ id: string }[]>`
    select v.id from public.venues v
    where v.kind in ('bar', 'pub', 'brewery')
      and extensions.st_dwithin(v.location, extensions.st_point(${lng}, ${lat})::extensions.geography, 1500)
    order by (v.kind = 'bar'), v.location operator(extensions.<->) extensions.st_point(${lng}, ${lat})::extensions.geography
    limit 14`;

  let skipped = 0;
  // Oldest first, so notifications and achievements come in order.
  const now = new Date();
  const posts = demoPosts(now)
    .map((post) => ({ post, at: drunkAt(post, now) }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const [i, { post, at }] of posts.entries()) {
    const author = users.get(post.by)!;
    const [beer] = await sql<{ id: string }[]>`
      select public.resolve_beer(beer_id) as id from public.beer_barcodes where barcode = ${post.barcode}`;
    if (!beer) {
      skipped++;
      continue;
    }
    const bar = post.bar === undefined ? null : (bars[post.bar % Math.max(bars.length, 1)]?.id ?? null);
    const level = post.level ?? 'verified';
    const [{ id: postId }] = await sql<[{ id: string }]>`
      insert into public.posts (author_id, beer_id, venue_id, serving, volume_ml, caption, consumed_at,
        created_at, is_retroactive, publish_to_feed, verification_level, verification)
      values (${author}, ${beer.id}, ${bar}, ${post.serving}, ${post.volume}, ${post.line === undefined ? null : lines.captions[post.line]!},
        ${at}, ${at}, false, true, ${level}, ${sql.json({ in_app: level !== 'unverified', fresh: true, near_venue: bar !== null, format_evidence: level === 'verified' })})
      returning id`;

    if (post.photo) {
      const bytes = new Uint8Array(await readFile(new URL(`photos/${post.photo}.jpg`, import.meta.url)));
      const [path, thumb] = [`${author}/demo-${i}.jpg`, `${author}/demo-${i}_thumb.jpg`];
      await Promise.all([upload(path, bytes), upload(thumb, bytes)]);
      await sql`
        insert into public.post_photos (post_id, path, thumb_path, source, width, height, taken_in_app)
        values (${postId}, ${path}, ${thumb}, 'camera', 1080, 1350, ${level !== 'unverified'})`;
    }
    for (const username of post.with ?? []) {
      await sql`insert into public.post_tags (post_id, user_id) values (${postId}, ${users.get(username)!})`;
    }
    for (const [username, type] of Object.entries(post.reactions ?? {})) {
      await sql`insert into public.reactions (post_id, user_id, type) values (${postId}, ${users.get(username)!}, ${type})`;
    }
    for (const [n, [username, line]] of (post.comments ?? []).entries()) {
      await sql`
        insert into public.comments (post_id, author_id, body, created_at)
        values (${postId}, ${users.get(username)!}, ${lines.comments[line]!}, ${new Date(at.getTime() + (n + 1) * 600_000)})`;
    }
  }

  // Nothing pops up on the first launch.
  await sql`update public.user_achievements set seen_at = now() where user_id = ${me}`;
  await sql`
    update public.notifications set read_at = now()
    where user_id = ${me} and id not in (
      select id from public.notifications where user_id = ${me} and type <> 'achievement' order by created_at desc limit 2)`;

  const [totals] = await sql`
    select (select count(*) from public.posts where author_id = ${me})::int as posts,
           (select count(*) from public.user_achievements where user_id = ${me})::int as achievements`;
  console.log(`Demo account ${DEMO_USERS[0]!.email}:`, totals, {
    friends: friends.length,
    bars: bars.length,
    skipped,
  });
} finally {
  await sql.end();
}
