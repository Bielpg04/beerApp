-- US-703 · A post can say at which venue it was drunk. create_post takes venue_id; the feed
-- and the tag inbox return the venue's id and name.

alter table public.posts add column venue_id uuid references public.venues (id) on delete set null;
create index posts_venue_idx on public.posts (venue_id) where venue_id is not null;

drop function public.create_post(uuid, text, int, text, jsonb, timestamptz, boolean, uuid[]);

create function public.create_post(
  beer_id uuid,
  serving text,
  volume_ml int default null,
  caption text default null,
  photo jsonb default null,
  consumed_at timestamptz default null,
  publish_to_feed boolean default null,
  tagged_user_ids uuid[] default '{}',
  venue_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  final_beer uuid;
  clean_caption text := nullif(trim(create_post.caption), '');
  photo_path text := photo ->> 'path';
  photo_thumb text := photo ->> 'thumbPath';
  drunk_at timestamptz := coalesce(create_post.consumed_at, now());
  new_id uuid;
  tags uuid[] := array(select distinct t from unnest(coalesce(create_post.tagged_user_ids, '{}')) t);
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = uid and p.onboarded_at is not null) then
    raise exception 'not_onboarded' using errcode = 'P0001';
  end if;

  final_beer := public.resolve_beer(create_post.beer_id);
  if final_beer is null or not exists (
    select 1 from public.beers b
    where b.id = final_beer and (b.status = 'approved' or b.created_by = uid)
  ) then
    raise exception 'beer_not_found' using errcode = 'P0001';
  end if;

  if create_post.serving is null or create_post.serving not in ('tap', 'bottle', 'can') then
    raise exception 'invalid_serving' using errcode = 'P0001';
  end if;
  if create_post.volume_ml is not null and create_post.volume_ml not between 50 and 5000 then
    raise exception 'invalid_volume' using errcode = 'P0001';
  end if;
  if char_length(clean_caption) > 500 then
    raise exception 'invalid_caption' using errcode = 'P0001';
  end if;

  -- A few minutes of tolerance for phones whose clock runs ahead.
  if drunk_at > now() + interval '5 minutes' then
    raise exception 'consumed_in_future' using errcode = 'P0001';
  end if;
  if drunk_at < '2000-01-01T00:00:00Z'::timestamptz then
    raise exception 'consumed_too_old' using errcode = 'P0001';
  end if;

  if photo is not null then
    if coalesce(photo ->> 'source', '') not in ('camera', 'library')
       or coalesce((photo ->> 'width')::int, 0) <= 0
       or coalesce((photo ->> 'height')::int, 0) <= 0 then
      raise exception 'invalid_photo' using errcode = 'P0001';
    end if;
    if (
      select count(*) from storage.objects o
      where o.bucket_id = 'post-photos'
        and o.name in (photo_path, photo_thumb)
        and o.owner_id = uid::text
        and (storage.foldername(o.name))[1] = uid::text
    ) <> 2 or photo_path = photo_thumb then
      raise exception 'photo_not_found' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.post_photos pp
      where pp.path in (photo_path, photo_thumb) or pp.thumb_path in (photo_path, photo_thumb)
    ) then
      raise exception 'photo_in_use' using errcode = 'P0001';
    end if;
  end if;

  if create_post.venue_id is not null and not exists (select 1 from public.venues v where v.id = create_post.venue_id) then
    raise exception 'venue_not_found' using errcode = 'P0001';
  end if;

  if cardinality(tags) > 10 then
    raise exception 'too_many_tags' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(tags) t
    where t = uid or not public.are_friends(uid, t) or public.is_blocked_between(uid, t)
  ) then
    raise exception 'invalid_tag' using errcode = 'P0001';
  end if;

  insert into public.posts (
    author_id, beer_id, venue_id, serving, volume_ml, caption, consumed_at, is_retroactive, publish_to_feed
  )
  values (
    uid, final_beer, create_post.venue_id, create_post.serving, create_post.volume_ml, clean_caption, drunk_at,
    drunk_at < now() - interval '1 hour',
    coalesce(create_post.publish_to_feed, drunk_at >= now() - interval '48 hours')
  )
  returning id into new_id;

  if photo is not null then
    insert into public.post_photos (post_id, path, thumb_path, source, exif_taken_at, width, height)
    values (
      new_id, photo_path, photo_thumb, photo ->> 'source',
      nullif(photo ->> 'exifTakenAt', '')::timestamptz,
      (photo ->> 'width')::int, (photo ->> 'height')::int
    );
  end if;

  insert into public.post_tags (post_id, user_id)
  select new_id, t from unnest(tags) t;

  return new_id;
end;
$$;


revoke execute on function public.create_post(uuid, text, int, text, jsonb, timestamptz, boolean, uuid[], uuid) from public, anon;
grant execute on function public.create_post(uuid, text, int, text, jsonb, timestamptz, boolean, uuid[], uuid) to authenticated;

drop function public.get_feed(timestamptz, uuid, int);

create function public.get_feed(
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
  comment_count int,
  tagged jsonb,
  venue_id uuid,
  venue_name text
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
      where c.post_id = po.id and public.comment_visible_to(c.id, uid)),
    public.tagged_people(po.id, uid),
    po.venue_id, ve.name
  from public.posts po
  join public.profiles pr on pr.id = po.author_id
  join public.beers b on b.id = po.beer_id
  left join public.post_photos ph on ph.post_id = po.id
  left join public.venues ve on ve.id = po.venue_id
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


revoke execute on function public.get_feed(timestamptz, uuid, int) from public, anon;
grant execute on function public.get_feed(timestamptz, uuid, int) to authenticated;

drop function public.my_tagged_posts(timestamptz, uuid, int);

create function public.my_tagged_posts(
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
  comment_count int,
  tagged jsonb,
  venue_id uuid,
  venue_name text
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
      where c.post_id = po.id and public.comment_visible_to(c.id, uid)),
    public.tagged_people(po.id, uid),
    po.venue_id, ve.name
  from public.posts po
  join public.profiles pr on pr.id = po.author_id
  join public.beers b on b.id = po.beer_id
  left join public.post_photos ph on ph.post_id = po.id
  left join public.venues ve on ve.id = po.venue_id
  where exists (select 1 from public.post_tags t where t.post_id = po.id and t.user_id = uid)
    and public.can_see_post(po.author_id, po.publish_to_feed)
    and (
      my_tagged_posts.before_created_at is null
      or po.created_at < my_tagged_posts.before_created_at
      or (po.created_at = my_tagged_posts.before_created_at and po.id < my_tagged_posts.before_id)
    )
  order by po.created_at desc, po.id desc
  limit least(greatest(coalesce(my_tagged_posts.max, 20), 1), 50);
end;
$$;


revoke execute on function public.my_tagged_posts(timestamptz, uuid, int) from public, anon;
grant execute on function public.my_tagged_posts(timestamptz, uuid, int) to authenticated;
