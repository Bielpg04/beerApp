-- US-503-T1 · Comments with one level of replies. Read only through post_comments() and
-- deleted only through delete_comment(), so hiding comments across blocks never lets anyone
-- probe who blocked whom. get_feed now counts the comments I can see.

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create index comments_post_idx on public.comments (post_id, created_at);
create index comments_parent_idx on public.comments (parent_id);

alter table public.comments enable row level security;
revoke all on public.comments from anon, authenticated;

/** A comment shows to me if neither its author nor its parent's author has a block with me. */
create function public.comment_visible_to(comment_id uuid, viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.comments c
    left join public.comments parent on parent.id = c.parent_id
    where c.id = comment_id
      and not public.is_blocked_between(viewer, c.author_id)
      and (parent.id is null or not public.is_blocked_between(viewer, parent.author_id))
  );
$$;

revoke execute on function public.comment_visible_to(uuid, uuid) from public, anon, authenticated;

create function public.add_comment(post_id uuid, body text, parent_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean text := trim(add_comment.body);
  new_id uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.posts p
    where p.id = add_comment.post_id and public.can_see_post(p.author_id, p.publish_to_feed)
  ) then
    raise exception 'post_not_found' using errcode = 'P0001';
  end if;
  if clean is null or char_length(clean) not between 1 and 500 then
    raise exception 'invalid_comment' using errcode = 'P0001';
  end if;
  if add_comment.parent_id is not null and not exists (
    select 1 from public.comments c
    where c.id = add_comment.parent_id and c.post_id = add_comment.post_id and c.parent_id is null
      and public.comment_visible_to(c.id, uid)
  ) then
    raise exception 'invalid_parent' using errcode = 'P0001';
  end if;

  insert into public.comments (post_id, author_id, parent_id, body)
  values (add_comment.post_id, uid, add_comment.parent_id, clean)
  returning id into new_id;
  return new_id;
end;
$$;

/** Deletes my comment, or any comment on my post (its replies go with it). */
create function public.delete_comment(comment_id uuid)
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
  delete from public.comments c
  using public.posts p
  where c.id = delete_comment.comment_id and p.id = c.post_id
    and (c.author_id = uid or p.author_id = uid)
    and public.comment_visible_to(c.id, uid);
  if not found then
    raise exception 'comment_not_found' using errcode = 'P0001';
  end if;
end;
$$;

/** The comments of a post I can see, oldest first, with their authors. */
create function public.post_comments(post_id uuid)
returns table (
  id uuid, parent_id uuid, author_id uuid, username text, display_name text, avatar_path text,
  body text, created_at timestamptz, can_delete boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.parent_id, c.author_id, pr.username::text, pr.display_name, pr.avatar_path, c.body, c.created_at,
         (c.author_id = (select auth.uid()) or p.author_id = (select auth.uid()))
  from public.comments c
  join public.posts p on p.id = c.post_id
  join public.profiles pr on pr.id = c.author_id
  where c.post_id = post_comments.post_id
    and public.can_see_post(p.author_id, p.publish_to_feed)
    and public.comment_visible_to(c.id, (select auth.uid()))
  order by c.created_at, c.id
  limit 200;
$$;

revoke execute on function public.add_comment(uuid, text, uuid), public.delete_comment(uuid), public.post_comments(uuid)
from public, anon;
grant execute on function public.add_comment(uuid, text, uuid), public.delete_comment(uuid), public.post_comments(uuid)
to authenticated;

-- ---------- get_feed: comments ----------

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
    (select count(*)::int from public.comments c
      where c.post_id = po.id and public.comment_visible_to(c.id, uid))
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

