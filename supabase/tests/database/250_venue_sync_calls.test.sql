-- US-701-T3 · At most 20 venue sync calls per user and hour.
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@example.com');

set local role service_role;
select is((select bool_and(public.venue_sync_register('00000000-0000-0000-0000-00000000000a')) from generate_series(1, 20)),
          true, '20 calls in an hour are fine');
select is(public.venue_sync_register('00000000-0000-0000-0000-00000000000a'), false, 'the 21st is refused');
reset role;
update public.venue_sync_calls set created_at = now() - interval '61 minutes';
set local role service_role;
select is(public.venue_sync_register('00000000-0000-0000-0000-00000000000a'), true, 'an hour later it works again');
reset role;
set local role authenticated;
select throws_ok($$ select public.venue_sync_register('00000000-0000-0000-0000-00000000000a') $$,
                 '42501', null, 'users cannot call it');

select * from finish();
rollback;
