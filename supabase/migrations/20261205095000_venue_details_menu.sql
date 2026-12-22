-- US-801 · The venue sheet shows the crowdsourced menu instead of the beers logged there.

drop function public.venue_details(uuid);

create function public.venue_details(venue_id uuid)
returns table (
  id uuid, name text, kind text, address text, city text, lng double precision, lat double precision,
  menu jsonb, friend_posts jsonb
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
           select jsonb_agg(jsonb_build_object(
             'beer_id', m.beer_id, 'beer_name', m.beer_name, 'beer_brand', m.beer_brand, 'serving', m.serving,
             'yes_votes', m.yes_votes, 'no_votes', m.no_votes, 'last_confirmed_at', m.last_confirmed_at,
             'my_vote', m.my_vote, 'median_price', m.median_price, 'currency', m.currency,
             'volume_ml', m.volume_ml, 'price_updated_at', m.price_updated_at
           ))
           from public.venue_menu(v.id) m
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

