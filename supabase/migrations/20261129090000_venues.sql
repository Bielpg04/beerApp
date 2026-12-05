-- US-701-T1/T4 · Venues (bars, pubs, biergartens, breweries). Filled from OpenStreetMap by the
-- venues-sync Edge Function, cell by cell (geohash precision 5) and refreshed every 30 days;
-- users can add a missing one where they are. Readable by every signed-in user; written only
-- through functions.

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  osm_type text check (osm_type in ('node', 'way', 'relation')),
  osm_id bigint,
  name text not null check (char_length(name) between 1 and 200),
  kind text not null default 'bar' check (kind in ('bar', 'pub', 'biergarten', 'brewery', 'other')),
  location extensions.geography(Point, 4326) not null,
  address text,
  city text,
  country char(2) check (country ~ '^[A-Z]{2}$'),
  source text not null check (source in ('osm', 'user')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (osm_type, osm_id),
  check ((source = 'osm') = (osm_id is not null))
);

create index venues_location_idx on public.venues using gist (location);
create index venues_name_trgm_idx on public.venues using gin (public.f_unaccent(lower(name)) extensions.gin_trgm_ops);
create index venues_created_by_idx on public.venues (created_by, created_at) where created_by is not null;

create trigger venues_set_updated_at
  before update on public.venues
  for each row execute function public.set_updated_at();

create table public.venue_tiles (
  geohash text primary key check (char_length(geohash) = 5),
  synced_at timestamptz not null default now()
);

alter table public.venues enable row level security;
alter table public.venue_tiles enable row level security;
revoke all on public.venues, public.venue_tiles from anon, authenticated;
grant select on public.venues to authenticated;
create policy "Signed-in users read venues" on public.venues for select to authenticated using (true);

-- Rough rectangles: Europe (with Iceland, Canaries and Cyprus), the 48 states, Alaska and Hawaii.
-- Same as supabase/functions/_shared/venues/geo.ts.
create function public.in_venue_coverage(lat double precision, lng double precision)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (lat between 34 and 72 and lng between -25 and 45)
      or (lat between 27 and 30 and lng between -19 and -13)
      or (lat between 34 and 36 and lng between 32 and 35)
      or (lat between 24 and 50 and lng between -125 and -66)
      or (lat between 51 and 72 and lng between -170 and -129)
      or (lat between 18 and 23 and lng between -161 and -154);
$$;

-- ---------- reads ----------

/** Venues in the visible area (nothing if the area is wider than ~0.5°: the map is too far out). */
create function public.venues_in_bbox(west double precision, south double precision, east double precision,
                                      north double precision, max int default 300)
returns table (id uuid, name text, kind text, lng double precision, lat double precision)
language sql
stable
set search_path = ''
as $$
  select v.id, v.name, v.kind, extensions.st_x(v.location::extensions.geometry), extensions.st_y(v.location::extensions.geometry)
  from public.venues v
  where east - west <= 0.5 and north - south <= 0.5
    and v.location operator(extensions.&&) extensions.st_makeenvelope(west, south, east, north, 4326)::extensions.geography
  order by v.id
  limit least(greatest(coalesce(max, 300), 1), 500);
$$;

create function public.venues_near(lng double precision, lat double precision, radius_m double precision default 300,
                                   max int default 20)
returns table (id uuid, name text, kind text, address text, distance_m double precision)
language sql
stable
set search_path = ''
as $$
  select v.id, v.name, v.kind, v.address,
         extensions.st_distance(v.location, extensions.st_point(lng, lat)::extensions.geography)
  from public.venues v
  where extensions.st_dwithin(v.location, extensions.st_point(lng, lat)::extensions.geography, least(radius_m, 5000))
  order by 5, v.id
  limit least(greatest(coalesce(max, 20), 1), 50);
$$;

/** Venues by name (typos and accents tolerated), nearest first when a position is given. */
create function public.search_venues(q text, lng double precision default null, lat double precision default null,
                                     max int default 20)
returns table (id uuid, name text, kind text, address text, city text, distance_m double precision)
language sql
stable
set search_path = ''
as $$
  with term as (select lower(public.f_unaccent(trim(q))) as t)
  select v.id, v.name, v.kind, v.address, v.city,
         case when lng is not null and lat is not null
              then extensions.st_distance(v.location, extensions.st_point(lng, lat)::extensions.geography) end
  from public.venues v, term
  where char_length(term.t) >= 2
    and (public.f_unaccent(lower(v.name)) like '%' || term.t || '%'
         or public.f_unaccent(lower(v.name)) operator(extensions.%) term.t
         or extensions.word_similarity(term.t, public.f_unaccent(lower(v.name))) >= 0.5)
  order by
    case when lng is not null and lat is not null
         then extensions.st_distance(v.location, extensions.st_point(lng, lat)::extensions.geography) end nulls last,
    extensions.similarity(public.f_unaccent(lower(v.name)), term.t) desc,
    v.id
  limit least(greatest(coalesce(max, 20), 1), 50);
$$;

revoke execute on function public.venues_in_bbox(double precision, double precision, double precision, double precision, int),
  public.venues_near(double precision, double precision, double precision, int),
  public.search_venues(text, double precision, double precision, int)
from public, anon;
grant execute on function public.venues_in_bbox(double precision, double precision, double precision, double precision, int),
  public.venues_near(double precision, double precision, double precision, int),
  public.search_venues(text, double precision, double precision, int)
to authenticated;

-- ---------- writes ----------

/** A user adds a missing venue where they are. A similar name within 100 m → venue_exists (detail = its id). */
create function public.create_venue(name text, lng double precision, lat double precision, kind text default 'bar')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean text := trim(regexp_replace(coalesce(create_venue.name, ''), '\s+', ' ', 'g'));
  here extensions.geography := extensions.st_point(create_venue.lng, create_venue.lat)::extensions.geography;
  existing uuid;
  new_id uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if char_length(clean) not between 1 and 100 then
    raise exception 'invalid_name' using errcode = 'P0001';
  end if;
  if create_venue.kind not in ('bar', 'pub', 'biergarten', 'brewery', 'other') then
    raise exception 'invalid_kind' using errcode = 'P0001';
  end if;
  if not public.in_venue_coverage(create_venue.lat, create_venue.lng) then
    raise exception 'outside_coverage' using errcode = 'P0001';
  end if;
  select v.id into existing from public.venues v
  where extensions.st_dwithin(v.location, here, 100)
    and extensions.similarity(public.f_unaccent(lower(v.name)), public.f_unaccent(lower(clean))) >= 0.4
  order by extensions.st_distance(v.location, here)
  limit 1;
  if existing is not null then
    raise exception 'venue_exists' using errcode = 'P0001', detail = existing::text;
  end if;
  if (select count(*) from public.venues v where v.created_by = uid and v.created_at > now() - interval '1 day') >= 10 then
    raise exception 'too_many_venues' using errcode = 'P0001';
  end if;

  insert into public.venues (name, kind, location, source, created_by)
  values (clean, create_venue.kind, here, 'user', uid)
  returning id into new_id;
  return new_id;
end;
$$;

revoke execute on function public.create_venue(text, double precision, double precision, text) from public, anon;
grant execute on function public.create_venue(text, double precision, double precision, text) to authenticated;

-- ---------- sync (service_role only, called by the venues-sync Edge Function) ----------

create function public.venue_tiles_to_sync(cells text[])
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select c from unnest(cells) c
  where not exists (
    select 1 from public.venue_tiles t where t.geohash = c and t.synced_at > now() - interval '30 days'
  );
$$;

create function public.venues_upsert(rows jsonb, cells text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.venues (osm_type, osm_id, name, kind, location, address, city, country, source)
  select r ->> 'osmType', (r ->> 'osmId')::bigint, left(r ->> 'name', 200), r ->> 'kind',
         extensions.st_point((r ->> 'lng')::double precision, (r ->> 'lat')::double precision)::extensions.geography,
         r ->> 'address', r ->> 'city', nullif(r ->> 'country', ''), 'osm'
  from jsonb_array_elements(coalesce(rows, '[]'::jsonb)) r
  on conflict (osm_type, osm_id) do update
    set name = excluded.name, kind = excluded.kind, location = excluded.location,
        address = excluded.address, city = excluded.city, country = excluded.country;

  insert into public.venue_tiles (geohash, synced_at)
  select c, now() from unnest(cells) c
  on conflict (geohash) do update set synced_at = now();
end;
$$;

revoke execute on function public.venue_tiles_to_sync(text[]), public.venues_upsert(jsonb, text[])
from public, anon, authenticated;
grant execute on function public.venue_tiles_to_sync(text[]), public.venues_upsert(jsonb, text[]) to service_role;
