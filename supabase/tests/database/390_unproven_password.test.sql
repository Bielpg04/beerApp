-- US-101 · A password chosen before the email was confirmed never opens the account.
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email, encrypted_password, email_confirmed_at)
values
  ('00000000-0000-0000-0000-00000000000a', 'victim@example.com', 'chosen-by-a-stranger', null),
  ('00000000-0000-0000-0000-00000000000b', 'review@example.com', '', now());

update auth.users set last_sign_in_at = now() where id = '00000000-0000-0000-0000-00000000000a';
select is(
  (select encrypted_password::text from auth.users where id = '00000000-0000-0000-0000-00000000000a'),
  'chosen-by-a-stranger',
  'nothing happens while the address is unconfirmed'
);

update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-00000000000a';
select is(
  (select encrypted_password::text from auth.users where id = '00000000-0000-0000-0000-00000000000a'),
  '',
  'confirming the address drops the password chosen before'
);

update auth.users set encrypted_password = 'set-later', email_confirmed_at = now() + interval '1 minute'
where id = '00000000-0000-0000-0000-00000000000b';
select is(
  (select encrypted_password::text from auth.users where id = '00000000-0000-0000-0000-00000000000b'),
  'set-later',
  'a password set on a confirmed account is kept'
);

select ok(
  not has_function_privilege('authenticated', 'public.clear_unproven_password()', 'execute'),
  'nobody can call the trigger function'
);

select * from finish();
rollback;
