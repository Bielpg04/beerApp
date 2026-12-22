-- US-701-T1/T4 · Venues: in an area, near a point, by name; created by users; synced from OSM by service_role.
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@example.com');
update public.profiles p set username = 'user_a', display_name = 'A', birthdate = '1990-01-01', country = 'ES', onboarded_at = now();

-- the OSM sync runs as service_role
set local role service_role;
select lives_ok($$ select public.venues_upsert(
  '[{"osmType":"node","osmId":1,"name":"Bar Marsella","kind":"bar","lat":41.3796,"lng":2.1714,"address":"Carrer de Sant Pau 65","city":"Barcelona","country":"ES"},
    {"osmType":"way","osmId":2,"name":"Garage Beer Co.","kind":"brewery","lat":41.3865,"lng":2.1566,"address":null,"city":null,"country":null},
    {"osmType":"node","osmId":3,"name":"Pub Lejos","kind":"pub","lat":41.5,"lng":2.4,"address":null,"city":null,"country":null}]'::jsonb,
  array['sp3e3']) $$, 'service_role saves OSM venues and marks the cell');
select lives_ok($$ select public.venues_upsert(
  '[{"osmType":"node","osmId":1,"name":"Bar Marsella (renamed)","kind":"bar","lat":41.3796,"lng":2.1714,"address":null,"city":null,"country":null}]'::jsonb,
  array['sp3e3']) $$, 'a second sync updates instead of duplicating');
select results_eq($$ select count(*)::int, max(name) filter (where osm_id = 1) from public.venues $$,
                  $$ values (3, 'Bar Marsella (renamed)'::text) $$, 'three venues, the first renamed');
select is((select count(*)::int from public.venue_tiles where geohash = 'sp3e3'), 1, 'the cell is marked synced');
select results_eq($$ select * from public.venue_tiles_to_sync(array['sp3e3', 'sp3e6']) $$,
                  $$ values ('sp3e6'::text) $$, 'only cells never synced (or stale) need syncing');
reset role;
update public.venue_tiles set synced_at = now() - interval '31 days';
set local role service_role;
select results_eq($$ select * from public.venue_tiles_to_sync(array['sp3e3']) $$,
                  $$ values ('sp3e3'::text) $$, 'and cells older than 30 days');

reset role;
create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');

select throws_ok($$ select public.venues_upsert('[]'::jsonb, array['x']) $$, '42501', null, 'users cannot run the sync upsert');
select results_eq($$ select name from public.venues_in_bbox(2.15, 41.37, 2.18, 41.39) order by name $$,
                  $$ values ('Bar Marsella (renamed)'::text), ('Garage Beer Co.'::text) $$, 'venues in the visible area');
select is_empty($$ select * from public.venues_in_bbox(-10, 35, 30, 60) $$, 'no venues for an area that is too big');
select results_eq($$ select name, round(distance_m)::int < 50 from public.venues_near(2.1714, 41.3797, 300) $$,
                  $$ values ('Bar Marsella (renamed)'::text, true) $$, 'venues near a point, with distance');
select results_eq($$ select name from public.search_venues('marsela') $$,
                  $$ values ('Bar Marsella (renamed)'::text) $$, 'search by name with a typo');
select results_eq($$ select name from public.search_venues('bar', 2.157, 41.386) limit 1 $$,
                  $$ values ('Bar Marsella (renamed)'::text) $$, 'search with a position');

select set_config('t.venue', public.create_venue('  La Cerve  ', 2.18, 41.40)::text, true);
select results_eq(format($$ select name, source, created_by from public.venues where id = %L $$, current_setting('t.venue')),
                  $$ values ('La Cerve'::text, 'user'::text, '00000000-0000-0000-0000-00000000000a'::uuid) $$,
                  'a user creates a venue where they are');
select throws_ok($$ select public.create_venue('Bar Marsela', 2.1715, 41.3797) $$,
                 'P0001', null, 'a venue with a similar name within 100 m already exists');
select throws_ok($$ select public.create_venue('Sydney Pub', 151.2, -33.9) $$,
                 'P0001', 'outside_coverage', 'only Europe and the USA');
select throws_ok($$ select public.create_venue('  ', 2.2, 41.41) $$, 'P0001', 'invalid_name', 'a name is needed');
reset role;
insert into public.venues (name, kind, location, source, created_by, created_at)
select 'V' || n, 'bar', extensions.st_point(2.3 + n * 0.01, 41.5)::extensions.geography, 'user', '00000000-0000-0000-0000-00000000000a', now()
from generate_series(1, 9) n;
set local role authenticated;
select throws_ok($$ select public.create_venue('Un altre', 2.9, 41.9) $$, 'P0001', 'too_many_venues', 'at most 10 a day');
select throws_ok($$ insert into public.venues (name, kind, location, source) values ('x', 'bar', 'POINT(2 41)', 'user') $$,
                 '42501', null, 'no direct writes');

select * from finish();
rollback;
