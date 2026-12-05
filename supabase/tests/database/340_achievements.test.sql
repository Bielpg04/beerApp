-- US-1201/1202 · Achievements: metrics, unlocking (once), prestige counts only verified posts,
-- the list with progress and who may see it.
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
update public.profiles p set username = 'user_' || right(p.id::text, 1), display_name = 'U', birthdate = '1990-01-01',
  country = 'ES', onboarded_at = now();
update public.profiles set is_private = true where id = '00000000-0000-0000-0000-00000000000a';
insert into public.beers (id, name, name_key, brand, brand_key, country, style_code, source)
select ('beef0000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'Beer ' || n, 'beer ' || n, 'B', 'b',
       (array['ES','FR','DE','BE','IE','IT'])[1 + n % 6], (array['lager','stout','ipa'])[1 + n % 3], 'off'
from generate_series(1, 12) n;

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

select ok((select count(*) >= 30 from public.achievements), 'there are at least 30 achievements');

-- a logs one beer: first_beer unlocks through the trigger
insert into public.posts (author_id, beer_id, serving, consumed_at)
values ('00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-000000000101', 'tap', now());
select results_eq($$ select code from public.user_achievements where user_id = '00000000-0000-0000-0000-00000000000a' $$,
                  $$ values ('first_beer'::text) $$, 'the first post unlocks first_beer');

-- ten different beers in five countries
insert into public.posts (author_id, beer_id, serving, consumed_at)
select '00000000-0000-0000-0000-00000000000a', ('beef0000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'tap', now()
from generate_series(2, 10) n;
select is((public.achievement_metrics('00000000-0000-0000-0000-00000000000a') ->> 'unique_beers')::int, 10, 'ten unique beers');
select is((public.achievement_metrics('00000000-0000-0000-0000-00000000000a') ->> 'countries')::int, 6, 'six countries');
select ok(exists (select 1 from public.user_achievements where user_id = '00000000-0000-0000-0000-00000000000a' and code = 'unique_10'),
          '10 unique beers unlocks unique_10');
select ok(exists (select 1 from public.user_achievements where user_id = '00000000-0000-0000-0000-00000000000a' and code = 'countries_5'),
          '5 countries unlocks countries_5');
select ok(not exists (select 1 from public.user_achievements where user_id = '00000000-0000-0000-0000-00000000000a' and code = 'unique_10_v'),
          'prestige achievements need verified posts');

-- verify ten of them: the prestige one unlocks
update public.posts set verification_level = 'verified' where author_id = '00000000-0000-0000-0000-00000000000a';
select ok(exists (select 1 from public.user_achievements where user_id = '00000000-0000-0000-0000-00000000000a' and code = 'unique_10_v'),
          'ten verified unique beers unlock the prestige one');
select is((select count(*)::int from public.user_achievements where user_id = '00000000-0000-0000-0000-00000000000a' and code = 'first_beer'), 1,
          'an achievement unlocks once');

set local role authenticated;
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select results_eq($$ select metric, value, threshold, unlocked_at is not null from public.user_achievement_list('00000000-0000-0000-0000-00000000000a') where code = 'unique_50' $$,
                  $$ values ('unique_beers'::text, 10, 50, false) $$, 'locked achievements show their progress');
select ok((select count(*) > 0 from public.unseen_achievements()), 'new achievements are unseen');
select public.mark_achievements_seen();
select is_empty($$ select * from public.unseen_achievements() $$, 'until marked as seen');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000c');
select is_empty($$ select * from public.user_achievement_list('00000000-0000-0000-0000-00000000000a') $$,
                'a stranger cannot see the achievements of a private profile');

select * from finish();
rollback;
