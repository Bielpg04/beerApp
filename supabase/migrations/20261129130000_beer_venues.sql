-- US-206 · Where a beer is served: the venues where it was logged in posts I can see (the
-- crowdsourced menus of S8 will add to it).

/** Venues where a beer (or a duplicate merged into it) was logged, nearest first when a position is given. */
create function public.beer_venues(beer_id uuid, lng double precision default null, lat double precision default null,
                                   max int default 20)
returns table (id uuid, name text, kind text, city text, post_count int, distance_m double precision)
language sql
stable
security definer
set search_path = ''
as $$
  with family as (
    select b.id from public.beers b
    where b.id = public.resolve_beer(beer_venues.beer_id) or b.merged_into = public.resolve_beer(beer_venues.beer_id)
  )
  select v.id, v.name, v.kind, v.city, count(*)::int,
         case when lng is not null and lat is not null
              then extensions.st_distance(v.location, extensions.st_point(lng, lat)::extensions.geography) end
  from public.posts po
  join public.venues v on v.id = po.venue_id
  where po.beer_id in (select id from family)
    and public.can_see_post(po.author_id, po.publish_to_feed)
  group by v.id
  order by 6 nulls last, 5 desc, v.name
  limit least(greatest(coalesce(max, 20), 1), 50);
$$;

revoke execute on function public.beer_venues(uuid, double precision, double precision, int) from public, anon;
grant execute on function public.beer_venues(uuid, double precision, double precision, int) to authenticated;
