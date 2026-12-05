-- US-901/902 · Verification computed on the server: in-app capture token, freshness, distance to the
-- venue and format evidence (scanned barcode for bottle/can, tap mode for draught).
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'U', birthdate = '1990-01-01',
  country = 'ES', onboarded_at = now();
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-0000000000a1', 'Lager', 'lager', 'Brew', 'brew', 'off'),
       ('beef0000-0000-0000-0000-0000000000a2', 'Other', 'other', 'Brew', 'brew', 'off');
insert into public.beer_barcodes (barcode, beer_id) values ('8410793001115', 'beef0000-0000-0000-0000-0000000000a1'),
                                                           ('5601234567892', 'beef0000-0000-0000-0000-0000000000a2');
insert into public.venues (id, name, kind, location, source, osm_type, osm_id)
values ('cafe0000-0000-0000-0000-000000000001', 'Bar', 'bar', 'POINT(2.1714 41.3796)', 'osm', 'node', 1);

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
-- a photo the app "uploaded": two storage objects owned by a
create function pg_temp.photo(n int) returns jsonb language plpgsql as $$
begin
  insert into storage.objects (bucket_id, name, owner_id)
  values ('post-photos', '00000000-0000-0000-0000-00000000000a/p' || n || '.jpg', '00000000-0000-0000-0000-00000000000a'),
         ('post-photos', '00000000-0000-0000-0000-00000000000a/p' || n || '_thumb.jpg', '00000000-0000-0000-0000-00000000000a');
  return jsonb_build_object('path', '00000000-0000-0000-0000-00000000000a/p' || n || '.jpg',
    'thumbPath', '00000000-0000-0000-0000-00000000000a/p' || n || '_thumb.jpg', 'source', 'camera', 'width', 10, 'height', 10);
end;
$$;
create function pg_temp.level(post uuid) returns text language sql as $$
  select verification_level from public.posts where id = post;
$$;

select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
set local role authenticated;
select throws_ok($$ select public.start_capture('selfie') $$, 'P0001', 'invalid_mode', 'only tap or barcode modes');
reset role;

-- 1. tap, camera, at the venue → verified
select set_config('t.tok', public.start_capture('tap')::text, true);
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap', photo => pg_temp.photo(1),
  venue_id => 'cafe0000-0000-0000-0000-000000000001', capture_token => current_setting('t.tok')::uuid,
  lat => 41.3797, lng => 2.1715)::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'verified', 'draught photo taken in the app at the venue is verified');
select is((select taken_in_app from public.post_photos where post_id = current_setting('t.p')::uuid), true, 'the photo is marked in-app');
select ok((select (verification ->> 'distance_m')::numeric < 150 from public.posts where id = current_setting('t.p')::uuid),
          'the distance is kept, not the position');
select throws_ok(format($$ select public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap', photo => pg_temp.photo(2), capture_token => %L) $$,
                        current_setting('t.tok')), 'P0001', 'capture_used', 'a capture token works once');

-- 2. bottle with the right barcode → verified; wrong barcode → partial; no barcode → partial
select set_config('t.tok', public.start_capture('barcode')::text, true);
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'bottle', photo => pg_temp.photo(3),
  capture_token => current_setting('t.tok')::uuid, scanned_barcode => '8410793001115')::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'verified', 'bottle with its barcode scanned is verified (no venue needed)');
select set_config('t.tok', public.start_capture('barcode')::text, true);
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'can', photo => pg_temp.photo(4),
  capture_token => current_setting('t.tok')::uuid, scanned_barcode => '5601234567892')::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'partial', 'a barcode of another beer leaves it partial');
select is((select verification ->> 'format_evidence' from public.posts where id = current_setting('t.p')::uuid), 'false',
          'and says what failed');
select set_config('t.tok', public.start_capture('tap')::text, true);
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'bottle', photo => pg_temp.photo(5),
  capture_token => current_setting('t.tok')::uuid)::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'partial', 'a bottle without a barcode is partial');

-- 3. far from the venue → partial
select set_config('t.tok', public.start_capture('tap')::text, true);
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap', photo => pg_temp.photo(6),
  venue_id => 'cafe0000-0000-0000-0000-000000000001', capture_token => current_setting('t.tok')::uuid,
  lat => 41.40, lng => 2.20)::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'partial', 'a photo far from the venue is partial');

-- 4. gallery photo, no photo, retroactive → unverified
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap', photo => pg_temp.photo(7))::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'unverified', 'no capture token (gallery) is unverified');
select set_config('t.tok', public.start_capture('tap')::text, true);
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap',
  consumed_at => now() - interval '3 days', photo => pg_temp.photo(8), capture_token => current_setting('t.tok')::uuid)::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'unverified', 'a retroactive post is unverified');
reset role;
select set_config('t.tok', (select public.start_capture('tap'))::text, true);
update public.capture_tokens set created_at = now() - interval '31 minutes' where id = current_setting('t.tok')::uuid;
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap', photo => pg_temp.photo(9),
  capture_token => current_setting('t.tok')::uuid)::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'unverified', 'an expired capture token counts as not in-app');

-- someone else's token
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select set_config('t.tok', public.start_capture('tap')::text, true);
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select set_config('t.p', public.create_post('beef0000-0000-0000-0000-0000000000a1', 'tap', photo => pg_temp.photo(10),
  capture_token => current_setting('t.tok')::uuid)::text, true);
select is(pg_temp.level(current_setting('t.p')::uuid), 'unverified', 'another user''s token does not count');

-- editing the serving of a verified post drops it
select set_config('t.p', (select id::text from public.posts where verification_level = 'verified' and serving = 'tap' limit 1), true);
select lives_ok(format($$ select public.update_post(%L, 'can', null, null,
  (select consumed_at from public.posts where id = %L), true) $$, current_setting('t.p'), current_setting('t.p')), 'change the serving');
select is(pg_temp.level(current_setting('t.p')::uuid), 'unverified', 'its evidence was for another format');

select is(public.counts_for_prestige('verified'), true, 'only verified posts count for prestige');
select is(public.counts_for_prestige('partial'), false, 'partial ones do not');

select * from finish();
rollback;
