-- US-1101/1102/1103 · Stats, computed on demand. For my own profile every post counts; for
-- someone else's, only the posts I can see, and nothing when their profile is private and we are
-- not friends (or there is a block). Volume defaults to 330 ml; a beer without brewery counts its
-- brand. The catalog is the approved, unmerged beers.

/** Whether `viewer` may see stats of `target` at all. */
create function public.can_see_stats(viewer uuid, target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select viewer = target or (
    not public.is_blocked_between(viewer, target)
    and exists (
      select 1 from public.profiles p
      where p.id = target and p.onboarded_at is not null
        and (not p.is_private or public.are_friends(viewer, target))
    )
  );
$$;

revoke execute on function public.can_see_stats(uuid, uuid) from public, anon, authenticated;

/** The posts of `target` that `viewer` may count. */
create function public.countable_posts(viewer uuid, target uuid)
returns setof public.posts
language sql
stable
security definer
set search_path = ''
as $$
  select po.* from public.posts po
  where po.author_id = target
    and public.can_see_stats(viewer, target)
    and (viewer = target or public.can_see_post(po.author_id, po.publish_to_feed));
$$;

revoke execute on function public.countable_posts(uuid, uuid) from public, anon, authenticated;

create function public.get_user_stats(user_id uuid, tz text default 'Europe/Madrid')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  zone text := coalesce(nullif(tz, ''), 'Europe/Madrid');
  result jsonb;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_see_stats(uid, get_user_stats.user_id) then
    return null;
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = zone) then
    zone := 'Europe/Madrid';
  end if;

  with p as (
    select po.*, b.name as beer_name, b.brand, b.brand_key, b.brewery_id, b.style_code, b.country,
           (po.consumed_at at time zone zone) as local_at
    from public.countable_posts(uid, get_user_stats.user_id) po
    join public.beers b on b.id = po.beer_id
  ),
  days as (
    select distinct (local_at)::date as d from p
  ),
  runs as (
    select d, d - (row_number() over (order by d))::int as grp from days
  ),
  streaks as (
    select grp, count(*)::int as len, max(d) as last_day from runs group by grp
  ),
  companion as (
    select pr.id, pr.username::text as username, pr.display_name, count(*)::int as n
    from p join public.post_tags t on t.post_id = p.id
    join public.profiles pr on pr.id = t.user_id
    where not public.is_blocked_between(uid, t.user_id)
    group by pr.id, pr.username, pr.display_name
    order by n desc, pr.username
    limit 1
  )
  select jsonb_build_object(
    'posts', (select count(*) from p),
    'unique_beers', (select count(distinct beer_id) from p),
    'liters', (select round(coalesce(sum(coalesce(volume_ml, 330)), 0) / 1000.0, 2) from p),
    'countries', (select count(distinct country) from p),
    'styles', (select count(distinct style_code) from p),
    'breweries', (select count(distinct coalesce(brewery_id::text, 'brand:' || brand_key)) from p),
    'venues', (select count(distinct venue_id) from p),
    'days', coalesce((
      select jsonb_object_agg(to_char(d, 'YYYY-MM-DD'), n)
      from (select local_at::date as d, count(*)::int as n from p
            where local_at >= (now() at time zone zone) - interval '1 year' group by 1) x
    ), '{}'::jsonb),
    'longest_streak', coalesce((select max(len) from streaks), 0),
    'current_streak', coalesce((
      select len from streaks where last_day >= ((now() at time zone zone)::date - 1) order by last_day desc limit 1
    ), 0),
    'weekdays', coalesce((
      select jsonb_object_agg(wd, n) from (select extract(dow from local_at)::int as wd, count(*)::int as n from p group by 1) x
    ), '{}'::jsonb),
    'hours', coalesce((
      select jsonb_object_agg(h, n) from (select extract(hour from local_at)::int as h, count(*)::int as n from p group by 1) x
    ), '{}'::jsonb),
    'top_beers', coalesce((
      select jsonb_agg(jsonb_build_object('id', beer_id, 'name', beer_name, 'brand', brand, 'count', n) order by n desc, beer_name)
      from (select beer_id, beer_name, brand, count(*)::int as n from p group by beer_id, beer_name, brand
            order by n desc, beer_name limit 5) x
    ), '[]'::jsonb),
    'top_venues', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'count', x.n) order by x.n desc, v.name)
      from (select venue_id, count(*)::int as n from p where venue_id is not null group by venue_id
            order by n desc limit 5) x
      join public.venues v on v.id = x.venue_id
    ), '[]'::jsonb),
    'companion', (select jsonb_build_object('id', id, 'username', username, 'display_name', display_name, 'count', n)
                  from companion),
    'visited_venues', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'name', v.name, 'count', x.n,
        'lng', extensions.st_x(v.location::extensions.geometry), 'lat', extensions.st_y(v.location::extensions.geometry)
      ) order by x.n desc, v.name)
      from (select venue_id, count(*)::int as n from p where venue_id is not null group by venue_id) x
      join public.venues v on v.id = x.venue_id
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

/** Share of the catalog I drank: in total or by country, brewery (or brand) or style. */
create function public.catalog_progress(user_id uuid, dimension text, max int default 50)
returns table (key text, label text, drunk int, total int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if dimension not in ('total', 'country', 'brewery', 'style') then
    raise exception 'invalid_dimension' using errcode = 'P0001';
  end if;
  if not public.can_see_stats(uid, catalog_progress.user_id) then
    return;
  end if;

  return query
  with catalog as (
    select b.id,
           case dimension
             when 'total' then 'total'
             when 'country' then b.country::text
             when 'brewery' then coalesce(b.brewery_id::text, 'brand:' || b.brand_key)
             else b.style_code
           end as k,
           case dimension
             when 'total' then 'total'
             when 'country' then b.country::text
             when 'brewery' then coalesce(br.name, b.brand)
             else b.style_code
           end as l
    from public.beers b
    left join public.breweries br on br.id = b.brewery_id
    where b.status = 'approved' and b.merged_into is null
  ),
  mine as (
    select distinct public.resolve_beer(po.beer_id) as beer_id
    from public.countable_posts(uid, catalog_progress.user_id) po
  ),
  groups as (
    select c.k, min(c.l) as l, count(*) filter (where c.id in (select beer_id from mine))::int as d, count(*)::int as t
    from catalog c
    where c.k is not null
    group by c.k
  )
  select g.k, g.l, g.d, g.t from groups g
  where g.d > 0 or dimension = 'total'
  order by g.d desc, g.t desc, g.l
  limit least(greatest(coalesce(max, 50), 1), 200);
end;
$$;

/** A group's beers (for the drill-down), the ones I drank first. */
create function public.catalog_group_beers(user_id uuid, dimension text, key text, max int default 200)
returns table (id uuid, name text, brand text, drunk boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if dimension not in ('country', 'brewery', 'style') then
    raise exception 'invalid_dimension' using errcode = 'P0001';
  end if;
  if not public.can_see_stats(uid, catalog_group_beers.user_id) then
    return;
  end if;

  return query
  with mine as (
    select distinct public.resolve_beer(po.beer_id) as beer_id
    from public.countable_posts(uid, catalog_group_beers.user_id) po
  )
  select b.id, b.name, b.brand, b.id in (select beer_id from mine)
  from public.beers b
  where b.status = 'approved' and b.merged_into is null
    and case dimension
          when 'country' then b.country::text = key
          when 'brewery' then coalesce(b.brewery_id::text, 'brand:' || b.brand_key) = key
          else b.style_code = key
        end
  order by 4 desc, b.name
  limit least(greatest(coalesce(max, 200), 1), 500);
end;
$$;

revoke execute on function public.get_user_stats(uuid, text), public.catalog_progress(uuid, text, int),
  public.catalog_group_beers(uuid, text, text, int)
from public, anon;
grant execute on function public.get_user_stats(uuid, text), public.catalog_progress(uuid, text, int),
  public.catalog_group_beers(uuid, text, text, int)
to authenticated;
