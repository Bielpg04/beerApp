-- US-1302 · Push tokens and per-type preferences; the dispatcher reads them as service_role.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'U', birthdate = '1990-01-01',
  country = 'ES', onboarded_at = now();

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.register_push_token('ExponentPushToken[aaa]', 'ios', 'ca') $$, 'a registers a token');
select throws_ok($$ select public.register_push_token('nope', 'ios', 'ca') $$, 'P0001', 'invalid_token', 'only Expo push tokens');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select lives_ok($$ select public.register_push_token('ExponentPushToken[aaa]', 'android', 'es') $$,
                'the same device signing in as b takes the token over');
select throws_ok($$ select * from public.push_tokens $$, '42501', null, 'tokens are not readable directly');
select results_eq($$ select type, push from public.my_notification_preferences() where type = 'reaction' $$,
                  $$ values ('reaction'::text, true) $$, 'push is on by default');
select lives_ok($$ select public.set_notification_preference('reaction', false) $$, 'b turns reactions off');
select results_eq($$ select push from public.my_notification_preferences() where type = 'reaction' $$,
                  $$ values (false) $$, 'and it sticks');

reset role;
set local role service_role;
select results_eq($$ select token, language from public.push_targets('00000000-0000-0000-0000-00000000000b', 'comment') $$,
                  $$ values ('ExponentPushToken[aaa]'::text, 'es'::text) $$, 'the dispatcher gets b''s tokens for comments');
select is_empty($$ select * from public.push_targets('00000000-0000-0000-0000-00000000000b', 'reaction') $$,
                'but none for a type b turned off');

select * from finish();
rollback;
