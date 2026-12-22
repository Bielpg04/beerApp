-- US-1301 · In-app notifications from friendships, reactions, comments, tags and achievements;
-- never to myself or across blocks; read through functions.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
  birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-0000000001a1', 'Lager', 'lager', 'Brew', 'brew', 'off');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.types(uid uuid) returns text[] language sql as $$
  select array_agg(type order by created_at, type) from public.notifications where user_id = uid;
$$;

-- friendship: request then accept
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select public.send_friend_request('00000000-0000-0000-0000-00000000000b');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select public.accept_friend_request('00000000-0000-0000-0000-00000000000a');
select is(pg_temp.types('00000000-0000-0000-0000-00000000000b'), array['friend_request'], 'b is told about the request');
select ok('friend_accepted' = any(pg_temp.types('00000000-0000-0000-0000-00000000000a')), 'a is told it was accepted');

-- a posts (first_beer achievement) and tags b
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select set_config('t.post', public.create_post('beef0000-0000-0000-0000-0000000001a1', 'tap',
  tagged_user_ids => array['00000000-0000-0000-0000-00000000000b']::uuid[])::text, true);
select ok('achievement' = any(pg_temp.types('00000000-0000-0000-0000-00000000000a')), 'a is told about the new achievement');
select ok('tag' = any(pg_temp.types('00000000-0000-0000-0000-00000000000b')), 'b is told they were tagged');

-- b reacts twice and comments; a reacts to their own post
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select public.react(current_setting('t.post')::uuid, 'cheers');
select public.react(current_setting('t.post')::uuid, 'fire');
select set_config('t.comment', public.add_comment(current_setting('t.post')::uuid, 'Salut!')::text, true);
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-00000000000a' and type = 'reaction'), 1,
          'changing a reaction does not notify again');
select ok('comment' = any(pg_temp.types('00000000-0000-0000-0000-00000000000a')), 'a is told about the comment');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select public.react(current_setting('t.post')::uuid, 'cheers');
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-00000000000a' and type = 'reaction'), 1,
          'my own reaction does not notify me');
select public.add_comment(current_setting('t.post')::uuid, 'Gràcies', current_setting('t.comment')::uuid);
select ok('reply' = any(pg_temp.types('00000000-0000-0000-0000-00000000000b')), 'b is told about the reply');

-- reading
set local role authenticated;
select results_eq($$ select type, actor_username, beer_name from public.my_notifications() where type = 'comment' $$,
                  $$ values ('comment'::text, 'user_b'::text, 'Lager'::text) $$, 'notifications come with the actor and the beer');
select ok(public.unread_notifications() > 0, 'they start unread');
select public.mark_notifications_read();
select is(public.unread_notifications(), 0, 'all marked read');
select throws_ok($$ select * from public.notifications $$, '42501', null, 'the table is not readable directly');
reset role;

-- blocks: c blocked by a; c's friend request does not reach a
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');
insert into public.friendships (user_low, user_high, requested_by, status)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000c', 'pending');
select ok(not ('friend_request' = any(coalesce(pg_temp.types('00000000-0000-0000-0000-00000000000a'), '{}'))),
          'nothing across a block');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select ok((select count(*) > 0 from public.my_notifications()), 'b sees their own notifications only');

select * from finish();
rollback;
