-- US-503-T1 · Comments with one level of replies, only on posts I can see; delete mine or any on my post.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

-- a posts; b and c are a's friends; c blocks b; d is a stranger and a is private.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c','d']) x;
update public.profiles p
set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
    birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
update public.profiles set is_private = true where id = '00000000-0000-0000-0000-00000000000a';
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now()),
       ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'accepted', now());
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-00000000000a', 'Lager', 'lager', 'Brew', 'brew', 'off');
insert into public.posts (id, author_id, beer_id, serving, consumed_at)
values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000a', 'tap', now()),
       ('a0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000a', 'tap', now());

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select throws_ok($$ select public.add_comment('a0000000-0000-0000-0000-000000000001', 'hi') $$,
                 '42501', 'not_authenticated', 'a session is required');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select set_config('t.root', public.add_comment('a0000000-0000-0000-0000-000000000001', '  Salut!  ')::text, true);
select results_eq($$ select username, body, parent_id from public.post_comments('a0000000-0000-0000-0000-000000000001') $$,
                  $$ values ('user_b'::text, 'Salut!'::text, null::uuid) $$, 'b comments (trimmed)');
select throws_ok($$ select public.add_comment('a0000000-0000-0000-0000-000000000001', '   ') $$,
                 'P0001', 'invalid_comment', 'not empty');
select throws_ok($$ select public.add_comment('a0000000-0000-0000-0000-000000000001', repeat('x', 501)) $$,
                 'P0001', 'invalid_comment', 'at most 500 characters');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000c');
select set_config('t.reply', public.add_comment('a0000000-0000-0000-0000-000000000001', 'Jo també', current_setting('t.root')::uuid)::text, true);
select is((select parent_id from public.post_comments('a0000000-0000-0000-0000-000000000001') where body = 'Jo també'),
          current_setting('t.root')::uuid, 'c replies to b');
select throws_ok(format($$ select public.add_comment('a0000000-0000-0000-0000-000000000001', 'x', %L) $$, current_setting('t.reply')),
                 'P0001', 'invalid_parent', 'no replies to replies');
select throws_ok(format($$ select public.add_comment('a0000000-0000-0000-0000-000000000002', 'x', %L) $$, current_setting('t.root')),
                 'P0001', 'invalid_parent', 'the parent must be on the same post');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000d');
select throws_ok($$ select public.add_comment('a0000000-0000-0000-0000-000000000001', 'hey') $$,
                 'P0001', 'post_not_found', 'not on a post I cannot see');
select is_empty($$ select * from public.post_comments('a0000000-0000-0000-0000-000000000001') $$,
                'nor read its comments');
select throws_ok($$ select * from public.comments $$, '42501', null, 'the table is not readable directly');

-- blocks hide comments both ways
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select results_eq($$ select username from public.post_comments('a0000000-0000-0000-0000-000000000001') $$,
                  $$ values ('user_b'::text) $$, 'b does not see the reply of c, who blocked b');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000c');
select is_empty($$ select * from public.post_comments('a0000000-0000-0000-0000-000000000001') $$,
                'c sees neither b''s comment nor its reply under it');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select results_eq($$ select username, can_delete from public.post_comments('a0000000-0000-0000-0000-000000000001') order by username $$,
                  $$ values ('user_b'::text, true), ('user_c'::text, true) $$, 'a sees both and may delete both');
select is((select comment_count from public.get_feed() where id = 'a0000000-0000-0000-0000-000000000001'), 2,
          'the feed counts the comments a can see');

-- deleting
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select is((select can_delete from public.post_comments('a0000000-0000-0000-0000-000000000001') where username = 'user_b'), true,
          'b may delete their own comment');
reset role;
insert into public.comments (id, post_id, author_id, body)
values ('cccc0000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'mine');
set local role authenticated;
select throws_ok($$ select public.delete_comment('cccc0000-0000-0000-0000-000000000001') $$,
                 'P0001', 'comment_not_found', 'b cannot delete a''s comment on a''s post');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select lives_ok(format($$ select public.delete_comment(%L) $$, current_setting('t.root')),
                'a deletes b''s comment on a''s post');
select is((select count(*)::int from public.post_comments('a0000000-0000-0000-0000-000000000001')), 1,
          'and its reply goes with it');
select lives_ok($$ select public.delete_comment('cccc0000-0000-0000-0000-000000000001') $$, 'a deletes their own');
select is((select count(*)::int from public.post_comments('a0000000-0000-0000-0000-000000000001')), 0, 'nothing left');

select * from finish();
rollback;
