-- US-801/802 · Crowdsourced menus and prices (Waze model). Each person votes once per item
-- (venue + beer + serving; the latest vote counts), a post at a venue is a "they have it" vote,
-- and an item shows while it was confirmed in the last 6 months and has at least as many yes
-- as no votes in that time. Prices give a 6-month median. Written only through functions.

create table public.venue_beer_votes (
  venue_id uuid not null references public.venues (id) on delete cascade,
  beer_id uuid not null references public.beers (id) on delete cascade,
  serving text not null check (serving in ('tap', 'bottle', 'can')),
  user_id uuid not null references public.profiles (id) on delete cascade,
  available boolean not null,
  voted_at timestamptz not null default now(),
  primary key (venue_id, beer_id, serving, user_id)
);

create index venue_beer_votes_beer_idx on public.venue_beer_votes (beer_id, serving);

create table public.venue_beer_prices (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  beer_id uuid not null references public.beers (id) on delete cascade,
  serving text not null check (serving in ('tap', 'bottle', 'can')),
  volume_ml smallint check (volume_ml between 50 and 5000),
  price numeric(6, 2) not null check (price between 0.30 and 100),
  currency char(3) not null,
  reported_by uuid not null references public.profiles (id) on delete cascade,
  reported_at timestamptz not null default now(),
  reported_on date not null default current_date,
  constraint venue_beer_prices_one_a_day unique (venue_id, beer_id, serving, reported_by, reported_on)
);

create index venue_beer_prices_item_idx on public.venue_beer_prices (venue_id, beer_id, serving, reported_at desc);

alter table public.venue_beer_votes enable row level security;
alter table public.venue_beer_prices enable row level security;
revoke all on public.venue_beer_votes, public.venue_beer_prices from anon, authenticated;

create function public.supported_currency(code text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select code in ('EUR', 'USD', 'GBP', 'CHF', 'DKK', 'SEK', 'NOK', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'ISK', 'TRY');
$$;

-- ---------- votes ----------

create function public.cast_venue_beer_vote(uid uuid, venue uuid, beer uuid, serving text, available boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.venue_beer_votes (venue_id, beer_id, serving, user_id, available, voted_at)
  values (venue, beer, serving, uid, available, now())
  on conflict (venue_id, beer_id, serving, user_id)
  do update set available = excluded.available, voted_at = now();
$$;

revoke execute on function public.cast_venue_beer_vote(uuid, uuid, uuid, text, boolean) from public, anon, authenticated;

/** "They have it" (true) or "not any more" (false) for a beer and serving at a venue. */
create function public.report_venue_beer(venue_id uuid, beer_id uuid, serving text, available boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  final_beer uuid := public.resolve_beer(report_venue_beer.beer_id);
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.venues v where v.id = report_venue_beer.venue_id) then
    raise exception 'venue_not_found' using errcode = 'P0001';
  end if;
  if final_beer is null or not exists (
    select 1 from public.beers b where b.id = final_beer and (b.status = 'approved' or b.created_by = uid)
  ) then
    raise exception 'beer_not_found' using errcode = 'P0001';
  end if;
  if report_venue_beer.serving is null or report_venue_beer.serving not in ('tap', 'bottle', 'can') then
    raise exception 'invalid_serving' using errcode = 'P0001';
  end if;
  if report_venue_beer.available is null then
    raise exception 'invalid_vote' using errcode = 'P0001';
  end if;
  perform public.cast_venue_beer_vote(uid, report_venue_beer.venue_id, final_beer, report_venue_beer.serving,
                                      report_venue_beer.available);
end;
$$;

-- A post at a venue is a "they have it" vote from its author.
create function public.vote_from_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.venue_id is not null then
    perform public.cast_venue_beer_vote(new.author_id, new.venue_id, new.beer_id, new.serving, true);
  end if;
  return new;
end;
$$;

create trigger posts_vote_venue_beer
  after insert on public.posts
  for each row execute function public.vote_from_post();

-- ---------- prices ----------

/** The price I paid (one per person, item and day: a new one replaces it). */
create function public.report_price(venue_id uuid, beer_id uuid, serving text, price numeric, currency text,
                                    volume_ml int default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  final_beer uuid := public.resolve_beer(report_price.beer_id);
  code text := upper(trim(coalesce(report_price.currency, '')));
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.venues v where v.id = report_price.venue_id) then
    raise exception 'venue_not_found' using errcode = 'P0001';
  end if;
  if final_beer is null or not exists (
    select 1 from public.beers b where b.id = final_beer and (b.status = 'approved' or b.created_by = uid)
  ) then
    raise exception 'beer_not_found' using errcode = 'P0001';
  end if;
  if report_price.serving is null or report_price.serving not in ('tap', 'bottle', 'can') then
    raise exception 'invalid_serving' using errcode = 'P0001';
  end if;
  if report_price.price is null or report_price.price not between 0.30 and 100 then
    raise exception 'invalid_price' using errcode = 'P0001';
  end if;
  if not public.supported_currency(code) then
    raise exception 'invalid_currency' using errcode = 'P0001';
  end if;
  if report_price.volume_ml is not null and report_price.volume_ml not between 50 and 5000 then
    raise exception 'invalid_volume' using errcode = 'P0001';
  end if;

  insert into public.venue_beer_prices (venue_id, beer_id, serving, volume_ml, price, currency, reported_by)
  values (report_price.venue_id, final_beer, report_price.serving, report_price.volume_ml, round(report_price.price, 2), code, uid)
  on conflict on constraint venue_beer_prices_one_a_day
  do update set price = excluded.price, currency = excluded.currency, volume_ml = excluded.volume_ml, reported_at = now();
  -- reporting a price also says they have it
  perform public.cast_venue_beer_vote(uid, report_price.venue_id, final_beer, report_price.serving, true);
end;
$$;

-- ---------- the menu ----------

create function public.venue_menu(venue_id uuid)
returns table (
  beer_id uuid, beer_name text, beer_brand text, serving text, yes_votes int, no_votes int,
  last_confirmed_at timestamptz, my_vote boolean, median_price numeric, currency text, volume_ml int,
  price_updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with votes as (
    select v.beer_id, v.serving,
           count(*) filter (where v.available)::int as yes,
           count(*) filter (where not v.available)::int as no,
           max(v.voted_at) filter (where v.available) as last_yes,
           bool_or(v.available) filter (where v.user_id = (select auth.uid())) as mine
    from public.venue_beer_votes v
    where v.venue_id = venue_menu.venue_id and v.voted_at > now() - interval '6 months'
    group by v.beer_id, v.serving
  ),
  recent_prices as (
    select p.* from public.venue_beer_prices p
    where p.venue_id = venue_menu.venue_id and p.reported_at > now() - interval '6 months'
  ),
  main_currency as (
    select distinct on (rp.beer_id, rp.serving) rp.beer_id, rp.serving, rp.currency
    from recent_prices rp
    group by rp.beer_id, rp.serving, rp.currency
    order by rp.beer_id, rp.serving, count(*) desc, rp.currency
  ),
  prices as (
    select rp.beer_id, rp.serving, mc.currency,
           round((percentile_cont(0.5) within group (order by rp.price))::numeric, 2) as median,
           mode() within group (order by rp.volume_ml) as volume,
           max(rp.reported_at) as updated
    from recent_prices rp
    join main_currency mc on mc.beer_id = rp.beer_id and mc.serving = rp.serving and mc.currency = rp.currency
    group by rp.beer_id, rp.serving, mc.currency
  )
  select v.beer_id, b.name, b.brand, v.serving, v.yes, v.no, v.last_yes, v.mine,
         p.median, p.currency::text, p.volume::int, p.updated
  from votes v
  join public.beers b on b.id = v.beer_id and (b.status = 'approved' or b.created_by = (select auth.uid()))
  left join prices p on p.beer_id = v.beer_id and p.serving = v.serving
  where v.last_yes is not null and v.yes >= v.no
  order by v.yes desc, v.last_yes desc, b.name;
$$;

revoke execute on function public.report_venue_beer(uuid, uuid, text, boolean),
  public.report_price(uuid, uuid, text, numeric, text, int), public.venue_menu(uuid)
from public, anon;
grant execute on function public.report_venue_beer(uuid, uuid, text, boolean),
  public.report_price(uuid, uuid, text, numeric, text, int), public.venue_menu(uuid)
to authenticated;
