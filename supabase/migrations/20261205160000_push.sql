-- US-1302 · Push notifications: Expo push tokens per device and per-type preferences (push on by
-- default). The push-dispatch Edge Function, called by a Database Webhook on notifications
-- inserts, reads them through push_targets() as service_role.

create table public.push_tokens (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[.+\]$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android', 'web')),
  language text not null default 'ca' check (language in ('ca', 'es', 'en')),
  updated_at timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);

create table public.notification_preferences (
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('friend_request', 'friend_accepted', 'reaction', 'comment', 'reply', 'tag', 'achievement')),
  push boolean not null default true,
  primary key (user_id, type)
);

alter table public.push_tokens enable row level security;
alter table public.notification_preferences enable row level security;
revoke all on public.push_tokens, public.notification_preferences from anon, authenticated;

/** Registers this device's token for me (taking it over if the device had another account). */
create function public.register_push_token(token text, platform text, language text default 'ca')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if register_push_token.token is null or register_push_token.token !~ '^Expo(nent)?PushToken\[.+\]$' then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;
  insert into public.push_tokens (token, user_id, platform, language)
  values (register_push_token.token, auth.uid(), register_push_token.platform,
          case when register_push_token.language in ('ca', 'es', 'en') then register_push_token.language else 'ca' end)
  on conflict on constraint push_tokens_pkey do update
    set user_id = excluded.user_id, platform = excluded.platform, language = excluded.language, updated_at = now();
end;
$$;

create function public.unregister_push_token(token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens t where t.token = unregister_push_token.token and t.user_id = (select auth.uid());
$$;

create function public.my_notification_preferences()
returns table (type text, push boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select k.type, coalesce(np.push, true)
  from unnest(array['friend_request', 'friend_accepted', 'reaction', 'comment', 'reply', 'tag', 'achievement']) with ordinality k(type, ord)
  left join public.notification_preferences np on np.user_id = (select auth.uid()) and np.type = k.type
  order by k.ord;
$$;

create function public.set_notification_preference(type text, push boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  insert into public.notification_preferences (user_id, type, push)
  values (auth.uid(), set_notification_preference.type, coalesce(set_notification_preference.push, true))
  on conflict on constraint notification_preferences_pkey do update set push = excluded.push;
end;
$$;

/** For push-dispatch: the tokens to notify for this recipient and type (none if turned off). */
create function public.push_targets(user_id uuid, type text)
returns table (token text, language text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.token, t.language from public.push_tokens t
  where t.user_id = push_targets.user_id
    and coalesce((select np.push from public.notification_preferences np
                  where np.user_id = push_targets.user_id and np.type = push_targets.type), true);
$$;

/** For push-dispatch: drop tokens Expo says are gone. */
create function public.forget_push_tokens(tokens text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens t where t.token = any(tokens);
$$;

revoke execute on function public.register_push_token(text, text, text), public.unregister_push_token(text),
  public.my_notification_preferences(), public.set_notification_preference(text, boolean)
from public, anon;
grant execute on function public.register_push_token(text, text, text), public.unregister_push_token(text),
  public.my_notification_preferences(), public.set_notification_preference(text, boolean)
to authenticated;
revoke execute on function public.push_targets(uuid, text), public.forget_push_tokens(text[]) from public, anon, authenticated;
grant execute on function public.push_targets(uuid, text), public.forget_push_tokens(text[]) to service_role;
