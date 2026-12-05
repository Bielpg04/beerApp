-- US-203-T3 · Reviewing pending user beers: admins only; approve, reject or merge into an existing one.
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b']) x;
update public.profiles p
set username = 'user_' || right(p.id::text, 1), display_name = 'U', birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
insert into public.app_admins (user_id) values ('00000000-0000-0000-0000-00000000000a');
insert into public.beers (id, name, name_key, brand, brand_key, source, status, created_by)
values ('beef0000-0000-0000-0000-00000000000a', 'Estrella Damm', 'estrella damm', 'Damm', 'damm', 'off', 'approved', null),
       ('beef0000-0000-0000-0000-0000000000e1', 'Rossa', 'rossa', 'Artesana', 'artesana', 'user', 'pending', '00000000-0000-0000-0000-00000000000b'),
       ('beef0000-0000-0000-0000-0000000000e2', 'Estrela', 'estrela', 'Dam', 'dam', 'user', 'pending', '00000000-0000-0000-0000-00000000000b'),
       ('beef0000-0000-0000-0000-0000000000e3', 'Spam', 'spam', 'Spam', 'spam', 'user', 'pending', '00000000-0000-0000-0000-00000000000b'),
       ('beef0000-0000-0000-0000-0000000000e4', 'Used', 'used', 'Used', 'used', 'user', 'pending', '00000000-0000-0000-0000-00000000000b');
insert into public.beer_barcodes (barcode, beer_id) values ('5601234567892', 'beef0000-0000-0000-0000-0000000000e2');
insert into public.posts (id, author_id, beer_id, serving, consumed_at)
values ('b0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'beef0000-0000-0000-0000-0000000000e2', 'tap', now()),
       ('b0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', 'beef0000-0000-0000-0000-0000000000e4', 'tap', now());

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select is(public.am_i_admin(), false, 'b is not an admin');
select throws_ok($$ select * from public.pending_beers() $$, 'P0001', 'admin_only', 'only admins see the queue');
select throws_ok($$ select public.review_beer('beef0000-0000-0000-0000-0000000000e1', 'approve') $$,
                 'P0001', 'admin_only', 'only admins review');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select is(public.am_i_admin(), true, 'a is an admin');
select results_eq($$ select name, created_by_username, post_count from public.pending_beers() order by name $$,
                  $$ values ('Estrela'::text, 'user_b'::text, 1), ('Rossa'::text, 'user_b'::text, 0),
                            ('Spam'::text, 'user_b'::text, 0), ('Used'::text, 'user_b'::text, 1) $$,
                  'the queue lists pending beers with who added them and how many posts use them');

select lives_ok($$ select public.review_beer('beef0000-0000-0000-0000-0000000000e1', 'approve') $$, 'approve');
select is((select status from public.beers where id = 'beef0000-0000-0000-0000-0000000000e1'), 'approved', 'it is approved');

select lives_ok($$ select public.review_beer('beef0000-0000-0000-0000-0000000000e2', 'merge', 'beef0000-0000-0000-0000-00000000000a') $$,
                'merge a duplicate into the existing beer');
reset role; -- the merged row is someone else's pending beer: read it as the owner
select results_eq(
  $$ select (select merged_into from public.beers where id = 'beef0000-0000-0000-0000-0000000000e2'),
            (select beer_id from public.posts where id = 'b0000000-0000-0000-0000-000000000001'),
            (select beer_id from public.beer_barcodes where barcode = '5601234567892') $$,
  $$ values ('beef0000-0000-0000-0000-00000000000a'::uuid, 'beef0000-0000-0000-0000-00000000000a'::uuid, 'beef0000-0000-0000-0000-00000000000a'::uuid) $$,
  'its posts and barcodes move to the existing beer'
);
set local role authenticated;

select lives_ok($$ select public.review_beer('beef0000-0000-0000-0000-0000000000e3', 'reject') $$, 'reject an unused beer');
select is((select count(*)::int from public.beers where id = 'beef0000-0000-0000-0000-0000000000e3'), 0, 'it is deleted');
select throws_ok($$ select public.review_beer('beef0000-0000-0000-0000-0000000000e4', 'reject') $$,
                 'P0001', 'beer_in_use', 'a beer with posts cannot be rejected, only merged');
select throws_ok($$ select public.review_beer('beef0000-0000-0000-0000-00000000000a', 'approve') $$,
                 'P0001', 'beer_not_pending', 'only pending beers are reviewed');

select * from finish();
rollback;
