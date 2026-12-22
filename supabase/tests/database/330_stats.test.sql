-- US-1101/1102/1103 · Stats: basics, calendar and streaks, habits, tops, companion, visited venues,
-- catalog percentages and a group's beers; only what the viewer may see.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c','d']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
  birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
update public.profiles set is_private = true where id = '00000000-0000-0000-0000-00000000000a';
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now());
insert into public.breweries (id, name, name_key, country, source)
values ('b0000000-0000-0000-0000-0000000000d1', 'Damm', 'damm', 'ES', 'obdb');
insert into public.beers (id, name, name_key, brand, brand_key, brewery_id, style_code, country, source)
values ('beef0000-0000-0000-0000-0000000000a1', 'Estrella', 'estrella', 'Damm', 'damm', 'b0000000-0000-0000-0000-0000000000d1', 'lager', 'ES', 'off'),
       ('beef0000-0000-0000-0000-0000000000a2', 'Voll', 'voll', 'Damm', 'damm', 'b0000000-0000-0000-0000-0000000000d1', 'lager', 'ES', 'off'),
       ('beef0000-0000-0000-0000-0000000000a3', 'Inedit', 'inedit', 'Damm', 'damm', 'b0000000-0000-0000-0000-0000000000d1', 'wheat', 'ES', 'off'),
       ('beef0000-0000-0000-0000-0000000000a4', 'Guinness', 'guinness', 'Guinness', 'guinness', null, 'stout', 'IE', 'off');
insert into public.venues (id, name, kind, location, source, osm_type, osm_id)
values ('cafe0000-0000-0000-0000-000000000001', 'Bar', 'bar', 'POINT(2.17 41.38)', 'osm', 'node', 1);
-- a's posts: 3 consecutive days (streak 3), then one 10 days earlier; one tagged with b twice
insert into public.posts (id, author_id, beer_id, venue_id, serving, volume_ml, consumed_at, publish_to_feed)
values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-0000000000a1', 'cafe0000-0000-0000-0000-000000000001', 'tap', 500, '2026-11-28T20:00:00Z', true),
       ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-0000000000a1', 'cafe0000-0000-0000-0000-000000000001', 'tap', null, '2026-11-29T20:00:00Z', true),
       ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-0000000000a4', null, 'bottle', 330, '2026-11-30T20:00:00Z', true),
       ('a0000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-0000000000a2', null, 'can', 440, '2026-11-18T12:00:00Z', false);
insert into public.post_tags (post_id, user_id)
values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b'),
       ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');

select set_config('t.s', public.get_user_stats('00000000-0000-0000-0000-00000000000a', 'UTC')::text, true);
select results_eq(
  $$ select (s ->> 'posts')::int, (s ->> 'unique_beers')::int, (s ->> 'liters')::numeric, (s ->> 'countries')::int,
            (s ->> 'styles')::int, (s ->> 'breweries')::int, (s ->> 'venues')::int
     from (select current_setting('t.s')::jsonb s) x $$,
  $$ values (4, 3, 1.60::numeric, 2, 2, 2, 1) $$,
  'basics (a missing volume counts 330 ml; a beer without brewery counts its brand)'
);
select is((current_setting('t.s')::jsonb -> 'days' ->> '2026-11-29')::int, 1, 'the calendar counts posts per day');
select is((current_setting('t.s')::jsonb ->> 'longest_streak')::int, 3, 'the longest streak of consecutive days');
select is((current_setting('t.s')::jsonb -> 'hours' ->> '20')::int, 3, 'posts per hour');
select is((current_setting('t.s')::jsonb -> 'top_beers' -> 0 ->> 'name'), 'Estrella', 'top beers');
select is((current_setting('t.s')::jsonb -> 'companion' ->> 'username'), 'user_b', 'the usual companion');
select is((current_setting('t.s')::jsonb -> 'companion' ->> 'count')::int, 2, 'with how many tags');
select is((current_setting('t.s')::jsonb -> 'visited_venues' -> 0 ->> 'count')::int, 2, 'visited venues with counts');

select results_eq($$ select drunk, total from public.catalog_progress('00000000-0000-0000-0000-00000000000a', 'total') $$,
                  $$ select 3, count(*)::int from public.beers where status = 'approved' and merged_into is null $$,
                  '3 of the catalog beers (seed data included)');
select results_eq($$ select key, drunk, total from public.catalog_progress('00000000-0000-0000-0000-00000000000a', 'country') $$,
                  $$ values ('ES'::text, 2, 3), ('IE'::text, 1, 1) $$, 'by country');
select results_eq($$ select label, drunk, total from public.catalog_progress('00000000-0000-0000-0000-00000000000a', 'brewery') order by label $$,
                  $$ values ('Damm'::text, 2, 3), ('Guinness'::text, 1, 1) $$, 'by brewery (or brand)');
select results_eq($$ select name, drunk from public.catalog_group_beers('00000000-0000-0000-0000-00000000000a', 'brewery', 'b0000000-0000-0000-0000-0000000000d1') $$,
                  $$ values ('Estrella'::text, true), ('Voll'::text, true), ('Inedit'::text, false) $$,
                  'a group''s beers, drunk first');

-- other viewers
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select is((public.get_user_stats('00000000-0000-0000-0000-00000000000a', 'UTC') ->> 'posts')::int, 3,
          'a friend counts only the posts they can see (not the one off the feed)');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000c');
select is(public.get_user_stats('00000000-0000-0000-0000-00000000000a', 'UTC'), null, 'a stranger gets nothing from a private profile');
select is_empty($$ select * from public.catalog_progress('00000000-0000-0000-0000-00000000000a', 'total') $$,
                 'nor its catalog progress');
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select is(public.get_user_stats('00000000-0000-0000-0000-00000000000a', 'UTC'), null, 'nor someone blocked');

select * from finish();
rollback;
