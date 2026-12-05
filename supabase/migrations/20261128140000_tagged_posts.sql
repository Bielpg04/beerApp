-- US-602-T1/T2 · My tag inbox: the posts I'm tagged in that I can see (same rows and cursor as
-- the feed), and removing myself from a post's tags.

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
  tagged jsonb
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
    public.tagged_people(po.id, uid)
  from public.posts po
  join public.profiles pr on pr.id = po.author_id
  join public.beers b on b.id = po.beer_id
  left join public.post_photos ph on ph.post_id = po.id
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

create function public.remove_my_tag(post_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  delete from public.post_tags t where t.post_id = remove_my_tag.post_id and t.user_id = auth.uid();
  if not found then
    raise exception 'tag_not_found' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.remove_my_tag(uuid) from public, anon;
grant execute on function public.remove_my_tag(uuid) to authenticated;
