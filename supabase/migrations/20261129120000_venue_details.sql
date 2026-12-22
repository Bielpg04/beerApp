-- US-702-T4 · A venue's sheet. Until the crowdsourced menus (S8), "beers at a venue" are the
-- ones logged there in posts I can see.

create function public.venue_details(venue_id uuid)
returns table (
  id uuid, name text, kind text, address text, city text, lng double precision, lat double precision,
  beers jsonb, friend_posts jsonb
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
  select v.id, v.name, v.kind, v.address, v.city,
         extensions.st_x(v.location::extensions.geometry), extensions.st_y(v.location::extensions.geometry),
         coalesce((
           select jsonb_agg(jsonb_build_object('id', x.beer_id, 'name', x.name, 'brand', x.brand, 'count', x.n)
                            order by x.n desc, x.name)
           from (
             select po.beer_id, b.name, b.brand, count(*)::int as n
             from public.posts po join public.beers b on b.id = po.beer_id
             where po.venue_id = v.id and public.can_see_post(po.author_id, po.publish_to_feed)
             group by po.beer_id, b.name, b.brand
             order by n desc, b.name
             limit 30
           ) x
         ), '[]'::jsonb),
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', y.id, 'beer_name', y.beer_name, 'author_id', y.author_id, 'author_username', y.username,
             'author_display_name', y.display_name, 'created_at', y.created_at
           ) order by y.created_at desc)
           from (
             select po.id, b.name as beer_name, po.author_id, pr.username::text, pr.display_name, po.created_at
             from public.posts po
             join public.beers b on b.id = po.beer_id
             join public.profiles pr on pr.id = po.author_id
             where po.venue_id = v.id
               and (po.author_id = uid or public.are_friends(uid, po.author_id))
               and public.can_see_post(po.author_id, po.publish_to_feed)
             order by po.created_at desc
             limit 10
           ) y
         ), '[]'::jsonb)
  from public.venues v
  where v.id = venue_details.venue_id;
end;
$$;

revoke execute on function public.venue_details(uuid) from public, anon;
grant execute on function public.venue_details(uuid) to authenticated;
