-- US-205-T1 · beer_history: how many times I drank a beer (merged duplicates included) and which friends did.
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c','d']) x;
update public.profiles p
set username = 'user_' || right(p.id::text, 1), display_name = 'User ' || upper(right(p.id::text, 1)),
    birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'accepted', now()),
       ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'accepted', now());
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-00000000000a', 'Lager', 'lager', 'Brew', 'brew', 'off'),
       ('beef0000-0000-0000-0000-00000000000b', 'Lager dup', 'lager dup', 'Brew', 'brew', 'off'),
       ('beef0000-0000-0000-0000-00000000000c', 'Other', 'other', 'Brew', 'brew', 'off');
insert into public.posts (author_id, beer_id, serving, consumed_at, publish_to_feed)
values ('00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000a', 'tap', now(), true),
       ('00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000b', 'tap', now(), false),
       ('00000000-0000-0000-0000-00000000000a', 'beef0000-0000-0000-0000-00000000000c', 'tap', now(), true),
       ('00000000-0000-0000-0000-00000000000b', 'beef0000-0000-0000-0000-00000000000a', 'tap', now(), true),
       ('00000000-0000-0000-0000-00000000000c', 'beef0000-0000-0000-0000-00000000000a', 'tap', now(), true),
       ('00000000-0000-0000-0000-00000000000c', 'beef0000-0000-0000-0000-00000000000b', 'tap', now(), true),
       ('00000000-0000-0000-0000-00000000000c', 'beef0000-0000-0000-0000-00000000000a', 'tap', now(), false),
       ('00000000-0000-0000-0000-00000000000d', 'beef0000-0000-0000-0000-00000000000a', 'tap', now(), true);
-- the duplicate was merged into the main beer after those posts
update public.beers set merged_into = 'beef0000-0000-0000-0000-00000000000a' where id = 'beef0000-0000-0000-0000-00000000000b';

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select throws_ok($$ select * from public.beer_history('beef0000-0000-0000-0000-00000000000a') $$,
                 '42501', 'not_authenticated', 'a session is required');
select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select is((select my_count from public.beer_history('beef0000-0000-0000-0000-00000000000a')), 2,
          'my posts of the beer and of its merged duplicate, published or not');
select results_eq(
  $$ select f ->> 'username', (f ->> 'count')::int
     from public.beer_history('beef0000-0000-0000-0000-00000000000a'), jsonb_array_elements(friends) f $$,
  $$ values ('user_c'::text, 2), ('user_b'::text, 1) $$,
  'friends who drank it, most first, counting only posts I can see; strangers left out'
);
select is((select my_count from public.beer_history('beef0000-0000-0000-0000-00000000000b')), 2,
          'asking for the duplicate counts the same');
select is((select jsonb_array_length(friends) from public.beer_history('beef0000-0000-0000-0000-00000000000c')), 0,
          'no friends drank the other beer');

select * from finish();
rollback;
