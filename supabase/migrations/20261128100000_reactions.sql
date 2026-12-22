-- US-502-T1 · Reactions: one per user and post (🍺 cheers, 🔥 fire, 😂 laugh, 🤤 drool), only on
-- posts I can see, written only through react(). get_feed now fills reaction_counts and my_reaction.

create table public.reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('cheers', 'fire', 'laugh', 'drool')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index reactions_user_idx on public.reactions (user_id);

alter table public.reactions enable row level security;
revoke all on public.reactions from anon, authenticated;
grant select on public.reactions to authenticated;

-- RLS on posts applies inside the subquery: reactions are visible when their post is.
create policy "Users read reactions of posts they may see" on public.reactions
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));

/** Sets my reaction to a post (or removes it with null). */
create function public.react(post_id uuid, type text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.posts p
    where p.id = react.post_id and public.can_see_post(p.author_id, p.publish_to_feed)
  ) then
    raise exception 'post_not_found' using errcode = 'P0001';
  end if;

  if react.type is null then
    delete from public.reactions r where r.post_id = react.post_id and r.user_id = uid;
    return;
  end if;
  if react.type not in ('cheers', 'fire', 'laugh', 'drool') then
    raise exception 'invalid_reaction' using errcode = 'P0001';
  end if;

  insert into public.reactions (post_id, user_id, type)
  values (react.post_id, uid, react.type)
  on conflict on constraint reactions_pkey do update set type = excluded.type, created_at = now();
end;
$$;

/** Who reacted to a post I can see, and how; newest first, without blocked users. */
create function public.post_reactions(post_id uuid)
returns table (id uuid, username text, display_name text, avatar_path text, type text, reacted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select pr.id, pr.username::text, pr.display_name, pr.avatar_path, r.type, r.created_at
  from public.reactions r
  join public.posts p on p.id = r.post_id
  join public.profiles pr on pr.id = r.user_id
  where r.post_id = post_reactions.post_id
    and public.can_see_post(p.author_id, p.publish_to_feed)
    and not public.is_blocked_between((select auth.uid()), r.user_id)
  order by r.created_at desc, pr.id
  limit 200;
$$;

/** Reaction counts by type and my reaction, for the post screen. */
create function public.post_reaction_summary(post_id uuid)
returns table (reaction_counts jsonb, my_reaction text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce((select jsonb_object_agg(x.type, x.n) from (
      select r.type, count(*)::int as n from public.reactions r where r.post_id = p.id group by r.type
    ) x), '{}'::jsonb),
    (select r.type from public.reactions r where r.post_id = p.id and r.user_id = (select auth.uid()))
  from public.posts p
  where p.id = post_reaction_summary.post_id and public.can_see_post(p.author_id, p.publish_to_feed);
$$;

revoke execute on function public.react(uuid, text), public.post_reactions(uuid), public.post_reaction_summary(uuid)
from public, anon;
grant execute on function public.react(uuid, text), public.post_reactions(uuid), public.post_reaction_summary(uuid)
to authenticated;

-- ---------- get_feed: reactions ----------

create or replace function public.get_feed(
  before_created_at timestamptz default null,
  before_id uuid default null,
  max int default 20
)
returns table (
  id uuid,
  author_id uuid,
  author_username text,
  author_display_name text,
  author_avatar_path text,
  beer_id uuid,
  beer_name text,
  beer_brand text,
  beer_image_thumb_url text,
  serving text,
  volume_ml int,
  caption text,
  consumed_at timestamptz,
  created_at timestamptz,
  is_retroactive boolean,
  verification_level text,
  photo_path text,
  photo_thumb_path text,
  photo_width int,
  photo_height int,
  reaction_counts jsonb,
  my_reaction text,
  comment_count int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  return query
  select
    po.id, po.author_id, pr.username::text, pr.display_name, pr.avatar_path,
    b.id, b.name, b.brand, b.image_thumb_url,
    po.serving, po.volume_ml::int, po.caption, po.consumed_at, po.created_at, po.is_retroactive, po.verification_level,
    ph.path, ph.thumb_path, ph.width::int, ph.height::int,
    coalesce((select jsonb_object_agg(r.type, r.n) from (
      select re.type, count(*)::int as n from public.reactions re where re.post_id = po.id group by re.type
    ) r), '{}'::jsonb),
    (select re.type from public.reactions re where re.post_id = po.id and re.user_id = uid),
    0
  from public.posts po
  join public.profiles pr on pr.id = po.author_id
  join public.beers b on b.id = po.beer_id
  left join public.post_photos ph on ph.post_id = po.id
  where po.publish_to_feed
    and (po.author_id = uid or public.are_friends(uid, po.author_id))
    and not public.is_blocked_between(uid, po.author_id)
    and (
      get_feed.before_created_at is null
      or po.created_at < get_feed.before_created_at
      or (po.created_at = get_feed.before_created_at and po.id < get_feed.before_id)
    )
  order by po.created_at desc, po.id desc
  limit least(greatest(coalesce(get_feed.max, 20), 1), 50);
end;
$$;

