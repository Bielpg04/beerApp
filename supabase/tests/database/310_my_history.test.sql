-- US-304 · My history with filters and a cursor.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'U', birthdate = '1990-01-01',
  country = 'ES', onboarded_at = now();
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now());
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-0000000000a1', 'Lager', 'lager', 'Brew', 'brew', 'off'),
       ('beef0000-0000-0000-0000-0000000000a2', 'Stout', 'stout', 'Brew', 'brew', 'off');
insert into public.venues (id, name, kind, location, source, osm_type, osm_id)
values ('cafe0000-0000-0000-0000-000000000001', 'Tap House', 'bar', 'POINT(2.170 41.380)', 'osm', 'node', 1),
       ('cafe0000-0000-0000-0000-000000000002', 'Bottle Shop', 'bar', 'POINT(2.172 41.381)', 'osm', 'node', 2),
       ('cafe0000-0000-0000-0000-000000000003', 'Stranger Bar', 'bar', 'POINT(2.174 41.382)', 'osm', 'node', 3);
insert into public.venue_beer_votes (venue_id, beer_id, serving, user_id, available)
values ('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'tap', '00000000-0000-0000-0000-00000000000c', true),
       ('cafe0000-0000-0000-0000-000000000002', 'beef0000-0000-0000-0000-0000000000a1', 'bottle', '00000000-0000-0000-0000-00000000000c', true),
       ('cafe0000-0000-0000-0000-000000000003', 'beef0000-0000-0000-0000-0000000000a2', 'tap', '00000000-0000-0000-0000-00000000000c', true);
-- b (friend) drank at the Bottle Shop; c (stranger, public) at the Stranger Bar
insert into public.posts (author_id, beer_id, venue_id, serving, consumed_at)
values ('00000000-0000-0000-0000-00000000000b', 'beef0000-0000-0000-0000-0000000000a2', 'cafe0000-0000-0000-0000-000000000002', 'can', now()),
       ('00000000-0000-0000-0000-00000000000c', 'beef0000-0000-0000-0000-0000000000a2', 'cafe0000-0000-0000-0000-000000000003', 'can', now());
-- a's own history
insert into public.posts (id, author_id, beer_id, venue_id, serving, consumed_at, publish_to_feed)
values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-0000000000a1', 'cafe0000-0000-0000-0000-000000000001', 'tap', '2026-11-20T20:00:00Z', true),
       ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-0000000000a2', null, 'can', '2026-10-01T20:00:00Z', false),
       ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-0000000000a1', null, 'bottle', '2026-09-01T20:00:00Z', true);
insert into public.post_tags (post_id, user_id) values ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');

select results_eq($$ select id from public.my_history() $$,
                  $$ values ('a0000000-0000-0000-0000-000000000001'::uuid), ('a0000000-0000-0000-0000-000000000002'::uuid), ('a0000000-0000-0000-0000-000000000003'::uuid) $$,
                  'all my posts, published or not, newest drunk first');
select results_eq($$ select id from public.my_history(beer => 'beef0000-0000-0000-0000-0000000000a1') $$,
                  $$ values ('a0000000-0000-0000-0000-000000000001'::uuid), ('a0000000-0000-0000-0000-000000000003'::uuid) $$, 'by beer');
select results_eq($$ select id, venue_name from public.my_history(venue => 'cafe0000-0000-0000-0000-000000000001') $$,
                  $$ values ('a0000000-0000-0000-0000-000000000001'::uuid, 'Tap House'::text) $$, 'by venue');
select results_eq($$ select id from public.my_history(friend => '00000000-0000-0000-0000-00000000000b') $$,
                  $$ values ('a0000000-0000-0000-0000-000000000003'::uuid) $$, 'by friend tagged');
select results_eq($$ select id from public.my_history(since => '2026-09-15', until => '2026-11-01') $$,
                  $$ values ('a0000000-0000-0000-0000-000000000002'::uuid) $$, 'by period');
select results_eq($$ select id from public.my_history(before_consumed_at => '2026-11-20T20:00:00Z', before_id => 'a0000000-0000-0000-0000-000000000001', max => 1) $$,
                  $$ values ('a0000000-0000-0000-0000-000000000002'::uuid) $$, 'paged by when it was drunk');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.my_history()), 1, 'only my own posts');

select * from finish();
rollback;
