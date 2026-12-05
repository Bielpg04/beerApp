-- US-502-T1 · One reaction per user and post, only on posts I can see, written through react().
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c','d']) x;
update public.profiles p
set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
    birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
update public.profiles set is_private = true where id = '00000000-0000-0000-0000-00000000000c';
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now());
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-00000000000a', 'Lager', 'lager', 'Brew', 'brew', 'off');
insert into public.posts (id, author_id, beer_id, serving, consumed_at)
values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000a', 'tap', now()),
       ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 'beef0000-0000-0000-0000-00000000000a', 'tap', now());

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select throws_ok($$ select public.react('a0000000-0000-0000-0000-000000000001', 'cheers') $$,
                 '42501', 'not_authenticated', 'a session is required');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select lives_ok($$ select public.react('a0000000-0000-0000-0000-000000000001', 'cheers') $$, 'b cheers the post of a');
select lives_ok($$ select public.react('a0000000-0000-0000-0000-000000000001', 'fire') $$, 'and changes it');
select results_eq($$ select user_id, type from public.reactions $$,
                  $$ values ('00000000-0000-0000-0000-00000000000b'::uuid, 'fire'::text) $$, 'one reaction, the latest');
select throws_ok($$ select public.react('a0000000-0000-0000-0000-000000000001', 'love') $$,
                 'P0001', 'invalid_reaction', 'only the four reactions');
select throws_ok($$ select public.react('c0000000-0000-0000-0000-000000000001', 'cheers') $$,
                 'P0001', 'post_not_found', 'not on a post I cannot see');
select throws_ok(
  $$ insert into public.reactions (post_id, user_id, type)
     values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'cheers') $$,
  '42501', null, 'no direct writes (nobody reacts for someone else)'
);

select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.react('a0000000-0000-0000-0000-000000000001', 'cheers') $$, 'a cheers their own post');
select results_eq(
  $$ select reaction_counts, my_reaction from public.get_feed() where id = 'a0000000-0000-0000-0000-000000000001' $$,
  $$ values ('{"cheers": 1, "fire": 1}'::jsonb, 'cheers'::text) $$,
  'the feed counts reactions by type and shows mine'
);
select results_eq(
  $$ select reaction_counts, my_reaction from public.post_reaction_summary('a0000000-0000-0000-0000-000000000001') $$,
  $$ values ('{"cheers": 1, "fire": 1}'::jsonb, 'cheers'::text) $$,
  'and so does the summary for the post screen'
);
select results_eq(
  $$ select username, type from public.post_reactions('a0000000-0000-0000-0000-000000000001') order by username $$,
  $$ values ('user_a'::text, 'cheers'::text), ('user_b'::text, 'fire'::text) $$,
  'who reacted and how'
);

-- a blocks b: b's reaction disappears from what a sees
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select results_eq(
  $$ select username from public.post_reactions('a0000000-0000-0000-0000-000000000001') $$,
  $$ values ('user_a'::text) $$, 'blocked users are left out of the list'
);
select lives_ok($$ select public.react('a0000000-0000-0000-0000-000000000001', null) $$, 'null removes my reaction');
select is((select count(*)::int from public.reactions where user_id = '00000000-0000-0000-0000-00000000000a'), 0, 'it is gone');

reset role;
insert into public.reactions (post_id, user_id, type)
values ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 'cheers');
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000d');
select is_empty($$ select * from public.reactions where post_id = 'c0000000-0000-0000-0000-000000000001' $$,
                'd sees no reactions of a post d cannot see');
select is_empty($$ select * from public.post_reactions('c0000000-0000-0000-0000-000000000001') $$,
                'nor the list');

select * from finish();
rollback;
