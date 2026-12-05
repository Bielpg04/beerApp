-- US-1401 · Reporting posts, comments and users; admins resolve them.
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c','d']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
  birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
-- d is private
update public.profiles set is_private = true where id = '00000000-0000-0000-0000-00000000000d';
insert into public.app_admins (user_id) values ('00000000-0000-0000-0000-00000000000c');
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-0000000001b1', 'Lager', 'lager', 'Brew', 'brew', 'off');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select set_config('t.post', public.create_post('beef0000-0000-0000-0000-0000000001b1', 'tap', caption => 'spam spam')::text, true);
select set_config('t.comment', public.add_comment(current_setting('t.post')::uuid, 'buy my stuff')::text, true);
select pg_temp.login_as('00000000-0000-0000-0000-00000000000d');
select set_config('t.private_post', public.create_post('beef0000-0000-0000-0000-0000000001b1', 'tap')::text, true);

select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select lives_ok(format($$ select public.report_content('post', %L, 'spam') $$, current_setting('t.post')), 'b reports a post');
select lives_ok(format($$ select public.report_content('post', %L, 'spam') $$, current_setting('t.post')), 'reporting it again is fine');
select lives_ok(format($$ select public.report_content('comment', %L, 'offensive', 'rude') $$, current_setting('t.comment')),
                'b reports a comment');
select lives_ok($$ select public.report_content('user', '00000000-0000-0000-0000-00000000000a', 'other', 'fake account') $$,
                'b reports a user');
select throws_ok(format($$ select public.report_content('post', %L, 'spam') $$, current_setting('t.private_post')),
                 'P0001', 'not_found', 'cannot report what b cannot see');
select throws_ok($$ select public.report_content('user', '00000000-0000-0000-0000-00000000000b', 'spam') $$,
                 'P0001', 'cannot_report_self', 'cannot report myself');
select throws_ok(format($$ select public.report_content('post', %L, 'boring') $$, current_setting('t.post')),
                 'P0001', 'invalid_reason', 'only known reasons');
select throws_ok(format($$ select public.report_content('post', %L, 'other', %L) $$, current_setting('t.post'), repeat('x', 501)),
                 'P0001', 'details_too_long', 'details up to 500 characters');
select throws_ok($$ select * from public.reports $$, '42501', null, 'reports are not readable directly');
select throws_ok($$ select * from public.open_reports() $$, '42501', 'not_admin', 'only admins list reports');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select throws_ok(format($$ select public.report_content('post', %L, 'spam') $$, current_setting('t.post')),
                 'P0001', 'cannot_report_self', 'cannot report my own post');

-- c (admin) also reports the post, then resolves
select pg_temp.login_as('00000000-0000-0000-0000-00000000000c');
select public.report_content('post', current_setting('t.post')::uuid, 'inappropriate');
select results_eq(
  format($$ select reports, reasons from public.open_reports() where target_type = 'post' and target_id = %L $$, current_setting('t.post')),
  $$ values (2, array['inappropriate', 'spam']) $$, 'reports are grouped by target, with every reason');
select is((select count(*)::int from public.open_reports()), 3, 'three things are reported');
select lives_ok(format($$ select public.resolve_report('comment', %L, 'dismiss') $$, current_setting('t.comment')), 'dismiss the comment');
select lives_ok(format($$ select public.resolve_report('post', %L, 'delete') $$, current_setting('t.post')), 'delete the post');
select is((select count(*)::int from public.open_reports()), 1, 'only the user report is left');
reset role;
select is((select count(*)::int from public.posts where id = current_setting('t.post')::uuid), 0, 'the post is gone');
select is((select count(*)::int from public.reports where status = 'actioned'), 0,
          'reports of deleted content go with it');

select * from finish();
rollback;
