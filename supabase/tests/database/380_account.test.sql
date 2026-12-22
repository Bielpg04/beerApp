-- US-1402 · Deleting a user takes all their data with it; proposed beers stay without author.
-- US-1403 · export_my_data() returns only my own data.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
  birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-0000000001c1', 'Lager', 'lager', 'Brew', 'brew', 'off');
insert into public.venues (id, name, kind, location, source, created_by)
values ('cafe0000-0000-0000-0000-0000000001c1', 'Bar', 'bar', extensions.st_point(2.17, 41.38)::extensions.geography, 'user',
        '00000000-0000-0000-0000-00000000000a');
insert into public.beers (name, name_key, brand, brand_key, source, status, created_by)
values ('Proposed Ale', 'proposed ale', 'Brand A', 'brand a', 'user', 'pending', '00000000-0000-0000-0000-00000000000a');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

-- a does a bit of everything
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select public.send_friend_request('00000000-0000-0000-0000-00000000000b');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select public.accept_friend_request('00000000-0000-0000-0000-00000000000a');
select set_config('t.b_post', public.create_post('beef0000-0000-0000-0000-0000000001c1', 'tap', caption => 'b post')::text, true);
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select set_config('t.a_post', public.create_post('beef0000-0000-0000-0000-0000000001c1', 'bottle', caption => 'mine',
  venue_id => 'cafe0000-0000-0000-0000-0000000001c1', tagged_user_ids => array['00000000-0000-0000-0000-00000000000b']::uuid[])::text, true);
select public.add_comment(current_setting('t.b_post')::uuid, 'nice');
select public.react(current_setting('t.b_post')::uuid, 'cheers');
select public.report_content('post', current_setting('t.b_post')::uuid, 'other');
select public.set_notification_preference('reaction', false);

select ok((public.export_my_data() -> 'profile' ->> 'username') = 'user_a', 'the export has my profile');
select is(jsonb_array_length(public.export_my_data() -> 'posts'), 1, 'only my posts');
select is(public.export_my_data() #>> '{posts,0,caption}', 'mine', 'with their content');
select is(jsonb_array_length(public.export_my_data() -> 'comments'), 1, 'my comments');
select is(jsonb_array_length(public.export_my_data() -> 'reactions'), 1, 'my reactions');
select is(jsonb_array_length(public.export_my_data() -> 'friends'), 1, 'my friends');
select ok(public.export_my_data() ? 'achievements' and public.export_my_data() ? 'reports'
          and public.export_my_data() ? 'notification_preferences' and public.export_my_data() ? 'blocks',
          'and the rest of what I did');
select set_config('request.jwt.claims', '', true);
select throws_ok($$ select public.export_my_data() $$, '42501', 'not_authenticated', 'nothing without a session');
reset role;

-- delete a
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 0, 'the profile is gone');
select is((select count(*)::int from public.posts where author_id = '00000000-0000-0000-0000-00000000000a'), 0, 'and the posts');
select is((select count(*)::int from public.comments c join public.posts p on p.id = c.post_id
           where p.id = current_setting('t.b_post')::uuid), 0, 'and the comments on others'' posts');
select is((select created_by from public.beers where name = 'Proposed Ale'), null, 'proposed beers stay, without author');

select * from finish();
rollback;
