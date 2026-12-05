-- US-801/802 · Crowdsourced menus and prices: one vote per person and item, posts at a venue vote,
-- stale or denied items hide, prices give a 6-month median.
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'U', birthdate = '1990-01-01',
  country = 'ES', onboarded_at = now();
insert into public.beers (id, name, name_key, brand, brand_key, source, status, created_by)
values ('beef0000-0000-0000-0000-0000000000a1', 'Lager', 'lager', 'Brew', 'brew', 'off', 'approved', null),
       ('beef0000-0000-0000-0000-0000000000a2', 'Stout', 'stout', 'Brew', 'brew', 'off', 'approved', null),
       ('beef0000-0000-0000-0000-0000000000a3', 'Secret', 'secret', 'Mine', 'mine', 'user', 'pending', '00000000-0000-0000-0000-00000000000c');
insert into public.venues (id, name, kind, location, source, osm_type, osm_id)
values ('cafe0000-0000-0000-0000-000000000001', 'Bar Marsella', 'bar', 'POINT(2.1714 41.3796)', 'osm', 'node', 1);

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select throws_ok($$ select public.report_venue_beer('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'tap', true) $$,
                 '42501', 'not_authenticated', 'a session is required');

-- a posts a Lager on tap at the bar: that is a "they have it" vote
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap', venue_id => 'cafe0000-0000-0000-0000-000000000001') $$,
                'a posts at the bar');
select results_eq($$ select beer_name, serving, yes_votes, no_votes, my_vote from public.venue_menu('cafe0000-0000-0000-0000-000000000001') $$,
                  $$ values ('Lager'::text, 'tap'::text, 1, 0, true) $$, 'the post counts as a vote');
select lives_ok($$ select public.report_venue_beer('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'tap', true) $$,
                'voting again');
select is((select yes_votes from public.venue_menu('cafe0000-0000-0000-0000-000000000001')), 1, 'still one vote per person');
select throws_ok($$ select public.report_venue_beer('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'glass', true) $$,
                 'P0001', 'invalid_serving', 'serving is validated');
select throws_ok($$ select public.report_venue_beer('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a3', 'tap', true) $$,
                 'P0001', 'beer_not_found', 'not a beer I cannot see');
select throws_ok($$ select public.report_venue_beer('cafe0000-0000-0000-0000-0000000000ff', 'beef0000-0000-0000-0000-0000000000a1', 'tap', true) $$,
                 'P0001', 'venue_not_found', 'the venue must exist');
select lives_ok($$ select public.report_venue_beer('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a2', 'bottle', true) $$,
                'a adds a Stout in bottle');

-- b and c say the Stout is gone: more no than yes hides it
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select lives_ok($$ select public.report_venue_beer('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a2', 'bottle', false) $$, 'b says no');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000c');
select lives_ok($$ select public.report_venue_beer('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a2', 'bottle', false) $$, 'c says no');
select results_eq($$ select beer_name from public.venue_menu('cafe0000-0000-0000-0000-000000000001') $$,
                  $$ values ('Lager'::text) $$, 'an item with more no than yes is hidden');

-- prices
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.report_price('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'tap', 3.50, 'EUR', 500) $$, 'a reports a price');
select lives_ok($$ select public.report_price('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'tap', 4.00, 'EUR', 500) $$, 'and corrects it the same day');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select lives_ok($$ select public.report_price('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'tap', 5.00, 'EUR', 500) $$, 'b reports another');
select results_eq($$ select median_price, currency, volume_ml from public.venue_menu('cafe0000-0000-0000-0000-000000000001') $$,
                  $$ values (4.50::numeric, 'EUR'::text, 500) $$, 'the menu shows the median (one price per person and day)');
select throws_ok($$ select public.report_price('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'tap', 250, 'EUR') $$,
                 'P0001', 'invalid_price', 'prices out of range are refused');
select throws_ok($$ select public.report_price('cafe0000-0000-0000-0000-000000000001', 'beef0000-0000-0000-0000-0000000000a1', 'tap', 3, 'XYZ') $$,
                 'P0001', 'invalid_currency', 'only known currencies');

-- stale: confirmed more than 6 months ago
reset role;
update public.venue_beer_votes set voted_at = now() - interval '7 months';
set local role authenticated;
select is_empty($$ select * from public.venue_menu('cafe0000-0000-0000-0000-000000000001') $$,
                'items not confirmed in 6 months are hidden');

select * from finish();
rollback;
