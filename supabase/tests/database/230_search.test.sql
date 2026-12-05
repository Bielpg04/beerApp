-- US-1001-T1 · Unified search of people and beers, tolerant to typos and accents.
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c','d','e']) x;
update public.profiles p set birthdate = '1990-01-01', country = 'ES', onboarded_at = now(),
  username = case right(p.id::text, 1) when 'a' then 'me_myself' when 'b' then 'biel' when 'c' then 'carla_r'
                                       when 'd' then 'blocked_guy' else 'pending_one' end,
  display_name = case right(p.id::text, 1) when 'b' then 'Biel Palomar' when 'c' then 'Càrla Roig' else 'U' end;
update public.profiles set onboarded_at = null where id = '00000000-0000-0000-0000-00000000000e';
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000a');
insert into public.beers (id, name, name_key, brand, brand_key, source, status, created_by)
values ('beef0000-0000-0000-0000-0000000000f1', 'Estrella Damm', 'estrella damm', 'Damm', 'damm', 'off', 'approved', null),
       ('beef0000-0000-0000-0000-0000000000f2', 'Voll-Damm', 'voll-damm', 'Damm', 'damm', 'off', 'approved', null),
       ('beef0000-0000-0000-0000-0000000000f3', 'Secret Ale', 'secret ale', 'Mine', 'mine', 'user', 'pending', '00000000-0000-0000-0000-00000000000b'),
       ('beef0000-0000-0000-0000-0000000000f4', 'My Ale', 'my ale', 'Mine', 'mine', 'user', 'pending', '00000000-0000-0000-0000-00000000000a');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select throws_ok($$ select * from public.search('biel') $$, '42501', 'not_authenticated', 'a session is required');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');

select results_eq($$ select kind, title from public.search('biel', 'people') $$,
                  $$ values ('person'::text, 'Biel Palomar'::text) $$, 'a person by username');
select results_eq($$ select title, subtitle, relationship from public.search('bial', 'people') limit 1 $$,
                  $$ values ('Biel Palomar'::text, '@biel'::text, 'none'::text) $$, 'with a typo');
select results_eq($$ select title from public.search('carla', 'people') $$,
                  $$ values ('Càrla Roig'::text) $$, 'by display name, without accents');
select is_empty($$ select * from public.search('blocked', 'people') $$, 'not blocked people');
select is_empty($$ select * from public.search('pending', 'people') $$, 'not people who have not finished onboarding');
select is_empty($$ select * from public.search('me_myself', 'people') $$, 'not me');

select results_eq($$ select title from public.search('estrela dam', 'beers') limit 1 $$,
                  $$ values ('Estrella Damm'::text) $$, 'a beer with typos');
select results_eq($$ select title from public.search('ale', 'beers') $$,
                  $$ values ('My Ale'::text) $$, 'my pending beers but not someone else''s');
select results_eq($$ select kind from public.search('d', 'all') $$, $$ select null::text where false $$,
                  'nothing under 2 characters');
select is((select count(*)::int from public.search('damm', 'all')),
          (select count(*)::int from public.search('damm', 'people')) + (select count(*)::int from public.search('damm', 'beers')),
          'all is people plus beers');

select * from finish();
rollback;
