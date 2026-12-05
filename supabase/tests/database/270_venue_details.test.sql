-- US-702-T4 / US-801 · A venue's sheet: its crowdsourced menu and friends' recent posts.
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'U', birthdate = '1990-01-01',
  country = 'ES', onboarded_at = now();
update public.profiles set is_private = true where id = '00000000-0000-0000-0000-00000000000c';
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now());
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-0000000000a1', 'Lager', 'lager', 'Brew', 'brew', 'off'),
       ('beef0000-0000-0000-0000-0000000000a2', 'Stout', 'stout', 'Brew', 'brew', 'off');
insert into public.venues (id, name, kind, location, address, source, osm_type, osm_id)
values ('cafe0000-0000-0000-0000-000000000001', 'Bar Marsella', 'bar', 'POINT(2.1714 41.3796)', 'Sant Pau 65', 'osm', 'node', 1),
       ('cafe0000-0000-0000-0000-000000000002', 'Lluny', 'pub', 'POINT(2.30 41.50)', null, 'osm', 'node', 2);
insert into public.posts (author_id, beer_id, venue_id, serving, consumed_at, created_at)
values ('00000000-0000-0000-0000-00000000000b', 'beef0000-0000-0000-0000-0000000000a1', 'cafe0000-0000-0000-0000-000000000001', 'tap', now(), now() - interval '1 hour'),
       ('00000000-0000-0000-0000-00000000000b', 'beef0000-0000-0000-0000-0000000000a1', 'cafe0000-0000-0000-0000-000000000001', 'tap', now(), now() - interval '2 hours'),
       ('00000000-0000-0000-0000-00000000000b', 'beef0000-0000-0000-0000-0000000000a2', 'cafe0000-0000-0000-0000-000000000001', 'can', now(), now() - interval '3 hours'),
       ('00000000-0000-0000-0000-00000000000c', 'beef0000-0000-0000-0000-0000000000a2', 'cafe0000-0000-0000-0000-000000000001', 'tap', now(), now()),
       ('00000000-0000-0000-0000-00000000000b', 'beef0000-0000-0000-0000-0000000000a1', 'cafe0000-0000-0000-0000-000000000002', 'tap', now(), now());

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');

select results_eq($$ select name, kind, address, round(lng::numeric, 4), round(lat::numeric, 4)
                     from public.venue_details('cafe0000-0000-0000-0000-000000000001') $$,
                  $$ values ('Bar Marsella'::text, 'bar'::text, 'Sant Pau 65'::text, 2.1714, 41.3796) $$, 'the venue');
select results_eq($$ select m ->> 'beer_name', m ->> 'serving'
                     from public.venue_details('cafe0000-0000-0000-0000-000000000001'), jsonb_array_elements(menu) m order by 1, 2 $$,
                  $$ values ('Lager'::text, 'tap'::text), ('Stout'::text, 'can'::text), ('Stout'::text, 'tap'::text) $$,
                  'the menu: what people logged or confirmed there');
select is((select jsonb_array_length(friend_posts) from public.venue_details('cafe0000-0000-0000-0000-000000000001')), 3,
          'my friends'' recent posts there');
select is_empty($$ select * from public.venue_details('cafe0000-0000-0000-0000-0000000000ff') $$, 'unknown venue');

select * from finish();
rollback;
