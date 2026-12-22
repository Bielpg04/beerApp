-- US-602-T1/T2 · Posts I'm tagged in (only those I can see) and removing myself from a tag.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
update public.profiles p
set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
    birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now());
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-00000000000a', 'Lager', 'lager', 'Brew', 'brew', 'off');
insert into public.posts (id, author_id, beer_id, serving, consumed_at, created_at, publish_to_feed)
values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000a', 'tap', now(), now() - interval '1 hour', true),
       ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000a', 'tap', now(), now() - interval '2 hours', false),
       ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000a', 'tap', now(), now() - interval '3 hours', true);
insert into public.post_tags (post_id, user_id)
values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b'),
       ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b'),
       ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b'),
       ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000c');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select throws_ok($$ select * from public.my_tagged_posts() $$, '42501', 'not_authenticated', 'a session is required');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select results_eq(
  $$ select id, author_username from public.my_tagged_posts() $$,
  $$ values ('a0000000-0000-0000-0000-000000000001'::uuid, 'user_a'::text), ('a0000000-0000-0000-0000-000000000003'::uuid, 'user_a'::text) $$,
  'the posts I am tagged in and can see, newest first (not the one off the feed)'
);
select results_eq(
  $$ select id from public.my_tagged_posts(
       before_created_at => (select created_at from public.posts where id = 'a0000000-0000-0000-0000-000000000001'),
       before_id => 'a0000000-0000-0000-0000-000000000001') $$,
  $$ values ('a0000000-0000-0000-0000-000000000003'::uuid) $$,
  'with the same cursor as the feed'
);

select lives_ok($$ select public.remove_my_tag('a0000000-0000-0000-0000-000000000003') $$, 'b removes their tag');
select results_eq($$ select id from public.my_tagged_posts() $$,
                  $$ values ('a0000000-0000-0000-0000-000000000001'::uuid) $$, 'it is gone from b''s list');
reset role;
select is((select count(*)::int from public.post_tags where post_id = 'a0000000-0000-0000-0000-000000000003'), 1,
          'other tags of the post stay');
set local role authenticated;
select throws_ok($$ select public.remove_my_tag('a0000000-0000-0000-0000-000000000003') $$,
                 'P0001', 'tag_not_found', 'nothing left to remove');

select * from finish();
rollback;
