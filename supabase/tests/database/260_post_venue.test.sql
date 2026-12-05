-- US-703 · A post can say at which venue the beer was drunk.
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@example.com');
update public.profiles p set username = 'user_a', display_name = 'A', birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-0000000000a1', 'Lager', 'lager', 'Brew', 'brew', 'off');
insert into public.venues (id, name, kind, location, source, osm_type, osm_id)
values ('cafe0000-0000-0000-0000-000000000001', 'Bar Marsella', 'bar', 'POINT(2.1714 41.3796)', 'osm', 'node', 1);

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');

select set_config('t.post', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap',
  venue_id => 'cafe0000-0000-0000-0000-000000000001')::text, true);
select is((select venue_id from public.posts where id = current_setting('t.post')::uuid),
          'cafe0000-0000-0000-0000-000000000001'::uuid, 'the post keeps its venue');
select results_eq(format($$ select venue_id, venue_name from public.get_feed() where id = %L $$, current_setting('t.post')),
                  $$ values ('cafe0000-0000-0000-0000-000000000001'::uuid, 'Bar Marsella'::text) $$,
                  'the feed shows it');
select lives_ok($$ select public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap') $$, 'the venue is optional');
select throws_ok($$ select public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap', venue_id => 'cafe0000-0000-0000-0000-0000000000ff') $$,
                 'P0001', 'venue_not_found', 'the venue must exist');
reset role;
delete from public.venues where id = 'cafe0000-0000-0000-0000-000000000001';
select is((select venue_id from public.posts where id = current_setting('t.post')::uuid), null,
          'a deleted venue leaves the post without one');

select * from finish();
rollback;
