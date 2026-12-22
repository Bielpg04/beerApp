-- US-701-T3 · Overpass is a free shared service: at most 20 venue sync calls per user and hour.

create table public.venue_sync_calls (
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index venue_sync_calls_user_idx on public.venue_sync_calls (user_id, created_at desc);

alter table public.venue_sync_calls enable row level security;
revoke all on public.venue_sync_calls from anon, authenticated;

/** Records a sync call and says whether it is within the limit (called by venues-sync). */
create function public.venue_sync_register(uid uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.venue_sync_calls c
      where c.user_id = uid and c.created_at > now() - interval '1 hour') >= 20 then
    return false;
  end if;
  delete from public.venue_sync_calls c where c.user_id = uid and c.created_at < now() - interval '1 day';
  insert into public.venue_sync_calls (user_id) values (uid);
  return true;
end;
$$;

revoke execute on function public.venue_sync_register(uuid) from public, anon, authenticated;
grant execute on function public.venue_sync_register(uuid) to service_role;
