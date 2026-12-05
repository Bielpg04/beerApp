-- US-203-T3 · Review queue for beers added by users. Admins are listed in app_admins (filled
-- by hand with SQL; US-1401 brings the full moderation panel).

create table public.app_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

create function public.am_i_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.app_admins a where a.user_id = (select auth.uid()));
$$;

create function public.pending_beers()
returns table (
  id uuid, name text, brand text, abv numeric, barcodes text[], created_by_username text,
  created_at timestamptz, post_count int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.am_i_admin() then
    raise exception 'admin_only' using errcode = 'P0001';
  end if;
  return query
  select b.id, b.name, b.brand, b.abv,
         array(select bc.barcode from public.beer_barcodes bc where bc.beer_id = b.id order by bc.barcode),
         pr.username::text, b.created_at,
         (select count(*)::int from public.posts po where po.beer_id = b.id)
  from public.beers b
  left join public.profiles pr on pr.id = b.created_by
  where b.status = 'pending' and b.merged_into is null
  order by b.created_at;
end;
$$;

/** approve · reject (only if no post uses it; it is deleted) · merge into an existing beer. */
create function public.review_beer(beer uuid, action text, merge_into uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  final_id uuid;
begin
  if not public.am_i_admin() then
    raise exception 'admin_only' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.beers b where b.id = review_beer.beer and b.status = 'pending' and b.merged_into is null
  ) then
    raise exception 'beer_not_pending' using errcode = 'P0001';
  end if;

  if review_beer.action = 'approve' then
    update public.beers set status = 'approved' where id = review_beer.beer;
  elsif review_beer.action = 'reject' then
    if exists (select 1 from public.posts po where po.beer_id = review_beer.beer) then
      raise exception 'beer_in_use' using errcode = 'P0001';
    end if;
    delete from public.beers where id = review_beer.beer;
  elsif review_beer.action = 'merge' then
    final_id := public.resolve_beer(review_beer.merge_into);
    if final_id is null or final_id = review_beer.beer
       or not exists (select 1 from public.beers b where b.id = final_id and b.status = 'approved') then
      raise exception 'invalid_merge_target' using errcode = 'P0001';
    end if;
    update public.posts set beer_id = final_id where beer_id = review_beer.beer;
    update public.beer_barcodes set beer_id = final_id where beer_id = review_beer.beer;
    update public.beers set merged_into = final_id where id = review_beer.beer;
  else
    raise exception 'invalid_action' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.am_i_admin(), public.pending_beers(), public.review_beer(uuid, text, uuid)
from public, anon;
grant execute on function public.am_i_admin(), public.pending_beers(), public.review_beer(uuid, text, uuid)
to authenticated;
