-- US-304 · My history: all my posts (published or not), newest drunk first, with filters
-- (beer and its merged duplicates, venue, friend tagged, period) and a cursor.

create function public.my_history(
  beer uuid default null, venue uuid default null, friend uuid default null,
  since timestamptz default null, until timestamptz default null,
  before_consumed_at timestamptz default null, before_id uuid default null, max int default 30
)
returns table (
  id uuid, beer_id uuid, beer_name text, beer_brand text, beer_image_thumb_url text, serving text, volume_ml int,
  consumed_at timestamptz, publish_to_feed boolean, is_retroactive boolean, venue_id uuid, venue_name text,
  photo_thumb_path text, tagged jsonb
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
  select po.id, b.id, b.name, b.brand, b.image_thumb_url, po.serving, po.volume_ml::int, po.consumed_at,
         po.publish_to_feed, po.is_retroactive, ve.id, ve.name, ph.thumb_path, public.tagged_people(po.id, uid)
  from public.posts po
  join public.beers b on b.id = po.beer_id
  left join public.venues ve on ve.id = po.venue_id
  left join public.post_photos ph on ph.post_id = po.id
  where po.author_id = uid
    and (my_history.beer is null or po.beer_id in (
      select x.id from public.beers x
      where x.id = public.resolve_beer(my_history.beer) or x.merged_into = public.resolve_beer(my_history.beer)))
    and (my_history.venue is null or po.venue_id = my_history.venue)
    and (my_history.friend is null or exists (
      select 1 from public.post_tags t where t.post_id = po.id and t.user_id = my_history.friend))
    and (my_history.since is null or po.consumed_at >= my_history.since)
    and (my_history.until is null or po.consumed_at < my_history.until)
    and (my_history.before_consumed_at is null or po.consumed_at < my_history.before_consumed_at
         or (po.consumed_at = my_history.before_consumed_at and po.id < my_history.before_id))
  order by po.consumed_at desc, po.id desc
  limit least(greatest(coalesce(max, 30), 1), 100);
end;
$$;

revoke execute on function public.my_history(uuid, uuid, uuid, timestamptz, timestamptz, timestamptz, uuid, int) from public, anon;
grant execute on function public.my_history(uuid, uuid, uuid, timestamptz, timestamptz, timestamptz, uuid, int) to authenticated;
