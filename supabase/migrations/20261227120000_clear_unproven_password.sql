-- US-101 · Whoever proves they own an email address owns the account, alone.
-- Sign-in is by emailed code, but the Auth API also accepts sign-ups with a password. Without
-- this, anyone could register somebody else's address with a password, wait for the real owner
-- to sign in with a code (which confirms the address) and then get in with that password.
-- So a password chosen before the address was confirmed is dropped when it is confirmed.
-- Passwords set later (App Review's account, see docs/RELEASING.md) are kept.

create function public.clear_unproven_password()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.encrypted_password := '';
  return new;
end;
$$;

revoke execute on function public.clear_unproven_password() from public, anon, authenticated;

create trigger on_auth_user_confirmed
  before update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.clear_unproven_password();
