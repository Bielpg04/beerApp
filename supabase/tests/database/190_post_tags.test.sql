-- US-601-T1 · Tagging friends in a post: only accepted friends without blocks, at most 10.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

-- a posts; b and c are a's friends; d is not; e is a friend who blocked a.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c','d','e']) x;
update public.profiles p
set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
    birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
update public.profiles set is_private = true where id = '00000000-0000-0000-0000-00000000000a';
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
select '00000000-0000-0000-0000-00000000000a', ('00000000-0000-0000-0000-00000000000' || x)::uuid,
       '00000000-0000-0000-0000-00000000000a', 'accepted', now()
from unnest(array['b','c','e']) x;
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000a');
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-00000000000a', 'Lager', 'lager', 'Brew', 'brew', 'off');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');

select set_config('t.post', public.create_post(
  'beef0000-0000-0000-0000-00000000000a', 'tap',
  tagged_user_ids => array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c',
                           '00000000-0000-0000-0000-00000000000b']::uuid[])::text, true);
select results_eq(
  format($$ select username from public.post_tags_of(%L) $$, current_setting('t.post')),
  $$ values ('user_b'::text), ('user_c'::text) $$,
  'a tags b and c (duplicates ignored), listed by name'
);
select results_eq(
  format($$ select jsonb_array_length(tagged), tagged -> 0 ->> 'username' from public.get_feed() where id = %L $$, current_setting('t.post')),
  $$ values (2, 'user_b'::text) $$,
  'the feed carries the tagged people'
);
select lives_ok($$ select public.create_post('beef0000-0000-0000-0000-00000000000a', 'tap') $$, 'tags are optional');
select throws_ok(
  $$ select public.create_post('beef0000-0000-0000-0000-00000000000a', 'tap', tagged_user_ids => array['00000000-0000-0000-0000-00000000000d']::uuid[]) $$,
  'P0001', 'invalid_tag', 'only friends can be tagged'
);
select throws_ok(
  $$ select public.create_post('beef0000-0000-0000-0000-00000000000a', 'tap', tagged_user_ids => array['00000000-0000-0000-0000-00000000000e']::uuid[]) $$,
  'P0001', 'invalid_tag', 'not someone with a block'
);
select throws_ok(
  $$ select public.create_post('beef0000-0000-0000-0000-00000000000a', 'tap', tagged_user_ids => array['00000000-0000-0000-0000-00000000000a']::uuid[]) $$,
  'P0001', 'invalid_tag', 'not myself'
);
select is((select count(*)::int from public.posts where author_id = '00000000-0000-0000-0000-00000000000a'), 2,
          'a refused tag creates no post');
select throws_ok(
  $$ select public.create_post('beef0000-0000-0000-0000-00000000000a', 'tap',
       tagged_user_ids => (select array_agg(gen_random_uuid()) from generate_series(1, 11))) $$,
  'P0001', 'too_many_tags', 'at most 10'
);
select throws_ok($$ select * from public.post_tags $$, '42501', null, 'the table is not readable directly');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select results_eq(
  format($$ select username from public.post_tags_of(%L) $$, current_setting('t.post')),
  $$ values ('user_b'::text), ('user_c'::text) $$,
  'b sees who is tagged'
);
-- c blocks b: b no longer sees c among the tagged people
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select results_eq(
  format($$ select username from public.post_tags_of(%L) $$, current_setting('t.post')),
  $$ values ('user_b'::text) $$,
  'tagged people with a block are left out'
);
select pg_temp.login_as('00000000-0000-0000-0000-00000000000d');
select is_empty(format($$ select * from public.post_tags_of(%L) $$, current_setting('t.post')),
                'someone who cannot see the post does not see its tags');

select * from finish();
rollback;
