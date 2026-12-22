-- US-206 · Where a beer is served (venues where it was logged in posts I can see).
begin;
create extension if not exists pgtap with schema extensions;

select plan(3);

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

select results_eq($$ select name, post_count from public.beer_venues('beef0000-0000-0000-0000-0000000000a1') order by name $$,
                  $$ values ('Bar Marsella'::text, 2), ('Lluny'::text, 1) $$, 'where a beer was logged');
select results_eq($$ select name from public.beer_venues('beef0000-0000-0000-0000-0000000000a1', 2.30, 41.50) limit 1 $$,
                  $$ values ('Lluny'::text) $$, 'nearest first when I give a position');
select is((select count(*)::int from public.beer_venues('beef0000-0000-0000-0000-0000000000a2')), 1,
          'posts I cannot see do not count');

select * from finish();
rollback;
