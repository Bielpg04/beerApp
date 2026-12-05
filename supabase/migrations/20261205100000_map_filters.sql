-- US-704 · Map filters: venues that have beer X, something on tap/bottle/can, or where my friends
-- (or I) drank. "Have" means a live menu item (confirmed in 6 months, at least as many yes as no).

create function public.venue_has_live_item(venue uuid, beer uuid, serving text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.venue_beer_votes v
    where v.venue_id = venue_has_live_item.venue
      and (venue_has_live_item.beer is null or v.beer_id = venue_has_live_item.beer)
      and (venue_has_live_item.serving is null or v.serving = venue_has_live_item.serving)
      and v.voted_at > now() - interval '6 months'
    group by v.beer_id, v.serving
    having count(*) filter (where v.available) > 0
       and count(*) filter (where v.available) >= count(*) filter (where not v.available)
  );
$$;

revoke execute on function public.venue_has_live_item(uuid, uuid, text) from public, anon, authenticated;

drop function public.venues_in_bbox(double precision, double precision, double precision, double precision, int);

create function public.venues_in_bbox(west double precision, south double precision, east double precision,
                                      north double precision, max int default 300, beer_id uuid default null,
                                      serving text default null, friends_only boolean default false)
returns table (id uuid, name text, kind text, lng double precision, lat double precision)
language sql
stable
security definer
set search_path = ''
as $$
  select v.id, v.name, v.kind, extensions.st_x(v.location::extensions.geometry), extensions.st_y(v.location::extensions.geometry)
  from public.venues v
  where east - west <= 0.5 and north - south <= 0.5
    and v.location operator(extensions.&&) extensions.st_makeenvelope(west, south, east, north, 4326)::extensions.geography
    and ((venues_in_bbox.beer_id is null and venues_in_bbox.serving is null)
         or public.venue_has_live_item(v.id, public.resolve_beer(venues_in_bbox.beer_id), venues_in_bbox.serving))
    and (not coalesce(friends_only, false) or exists (
      select 1 from public.posts po
      where po.venue_id = v.id
        and (po.author_id = (select auth.uid()) or public.are_friends((select auth.uid()), po.author_id))
        and public.can_see_post(po.author_id, po.publish_to_feed)
    ))
  order by v.id
  limit least(greatest(coalesce(max, 300), 1), 500);
$$;

revoke execute on function public.venues_in_bbox(double precision, double precision, double precision, double precision, int, uuid, text, boolean) from public, anon;
grant execute on function public.venues_in_bbox(double precision, double precision, double precision, double precision, int, uuid, text, boolean) to authenticated;

