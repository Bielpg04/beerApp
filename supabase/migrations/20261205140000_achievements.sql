-- US-1201 · Achievements. Each one is a metric and a threshold; prestige ones count only verified
-- posts. Names and descriptions are translated in the app (achievements.<code>). Unlocked by
-- evaluate_achievements(), which triggers call when something that can unlock one changes.

create table public.achievements (
  code text primary key,
  metric text not null,
  threshold int not null check (threshold > 0),
  prestige boolean not null default false,
  icon text not null,
  sort_order smallint not null unique
);

create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  code text not null references public.achievements (code) on delete cascade,
  unlocked_at timestamptz not null default now(),
  seen_at timestamptz,
  primary key (user_id, code)
);

alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
revoke all on public.achievements, public.user_achievements from anon, authenticated;
grant select on public.achievements to authenticated;
create policy "Signed-in users read achievements" on public.achievements for select to authenticated using (true);

insert into public.achievements (code, metric, threshold, prestige, icon, sort_order) values
  ('first_beer', 'posts', 1, false, '🍺', 1),
  ('posts_25', 'posts', 25, false, '📒', 2),
  ('posts_100', 'posts', 100, false, '📚', 3),
  ('posts_500', 'posts', 500, false, '🏛️', 4),
  ('unique_10', 'unique_beers', 10, false, '🔟', 10),
  ('unique_50', 'unique_beers', 50, false, '🎯', 11),
  ('unique_100', 'unique_beers', 100, false, '💯', 12),
  ('unique_500', 'unique_beers', 500, false, '🏆', 13),
  ('unique_1000', 'unique_beers', 1000, false, '👑', 14),
  ('countries_5', 'countries', 5, false, '🗺️', 20),
  ('countries_10', 'countries', 10, false, '✈️', 21),
  ('countries_25', 'countries', 25, false, '🌍', 22),
  ('styles_5', 'styles', 5, false, '🎨', 30),
  ('styles_10', 'styles', 10, false, '🌈', 31),
  ('venues_10', 'venues', 10, false, '🧭', 40),
  ('venues_50', 'venues', 50, false, '🗺', 41),
  ('venues_100', 'venues', 100, false, '🏙️', 42),
  ('loyal_10', 'loyal_venue', 10, false, '🏠', 43),
  ('social_10', 'social_posts', 10, false, '🍻', 50),
  ('waze_25', 'contributions', 25, false, '📝', 60),
  ('verified_10', 'verified_posts', 10, false, '✅', 70),
  ('verified_50', 'verified_posts', 50, false, '🟢', 71),
  ('weekends_4', 'weekend_streak', 4, false, '📅', 80),
  ('weekends_12', 'weekend_streak', 12, false, '🔥', 81),
  ('completist', 'complete_brewery', 1, false, '🧩', 90),
  ('unique_10_v', 'unique_beers', 10, true, '🥉', 100),
  ('unique_50_v', 'unique_beers', 50, true, '🥈', 101),
  ('countries_5_v', 'countries', 5, true, '🥇', 102),
  ('venues_10_v', 'venues', 10, true, '🎖️', 103),
  ('styles_3_v', 'styles', 3, true, '🏅', 104),
  ('styles_10_v', 'styles', 10, true, '💎', 105);

/** Every metric for a user, also each one counting only verified posts (key suffix _verified). */
create function public.achievement_metrics(user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with p as (
    select po.*, public.resolve_beer(po.beer_id) as final_beer, b.country, b.style_code,
           public.counts_for_prestige(po.verification_level) as verified
    from public.posts po join public.beers b on b.id = po.beer_id
    where po.author_id = achievement_metrics.user_id
  ),
  weeks as (
    select distinct date_trunc('week', consumed_at)::date as w from p
    where extract(isodow from consumed_at) in (5, 6, 7)
  ),
  week_runs as (
    select w, w - (row_number() over (order by w) * 7)::int as grp from weeks
  ),
  complete as (
    select exists (
      select 1 from public.beers b
      where b.status = 'approved' and b.merged_into is null and b.brewery_id is not null
      group by b.brewery_id
      having count(*) >= 5 and bool_and(b.id in (select final_beer from p))
    ) as done
  )
  select jsonb_build_object(
    'posts', (select count(*) from p),
    'unique_beers', (select count(distinct final_beer) from p),
    'countries', (select count(distinct country) from p),
    'styles', (select count(distinct style_code) from p),
    'venues', (select count(distinct venue_id) from p),
    'loyal_venue', coalesce((select max(n) from (select count(*) as n from p where venue_id is not null group by venue_id) x), 0),
    'social_posts', (select count(*) from p where exists (select 1 from public.post_tags t where t.post_id = p.id)),
    'contributions', (select count(*) from public.venue_beer_votes v where v.user_id = achievement_metrics.user_id)
                     + (select count(*) from public.venue_beer_prices pr where pr.reported_by = achievement_metrics.user_id),
    'verified_posts', (select count(*) from p where verified),
    'weekend_streak', coalesce((select max(n) from (select count(*) as n from week_runs group by grp) x), 0),
    'complete_brewery', (select case when done then 1 else 0 end from complete),
    'posts_verified', (select count(*) from p where verified),
    'unique_beers_verified', (select count(distinct final_beer) from p where verified),
    'countries_verified', (select count(distinct country) from p where verified),
    'styles_verified', (select count(distinct style_code) from p where verified),
    'venues_verified', (select count(distinct venue_id) from p where verified)
  );
$$;

revoke execute on function public.achievement_metrics(uuid) from public, anon, authenticated;

/** Unlocks every achievement the user now meets; returns the new ones. */
create function public.evaluate_achievements(user_id uuid)
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
declare
  m jsonb := public.achievement_metrics(evaluate_achievements.user_id);
begin
  return query
  insert into public.user_achievements (user_id, code)
  select evaluate_achievements.user_id, a.code
  from public.achievements a
  where coalesce((m ->> (a.metric || case when a.prestige then '_verified' else '' end))::int, 0) >= a.threshold
  on conflict do nothing
  returning code;
end;
$$;

revoke execute on function public.evaluate_achievements(uuid) from public, anon, authenticated;

-- ---------- triggers ----------

create function public.evaluate_achievements_for_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(new);
  who uuid;
begin
  who := case tg_table_name
    when 'posts' then (row_data ->> 'author_id')::uuid
    when 'post_tags' then (select p.author_id from public.posts p where p.id = (row_data ->> 'post_id')::uuid)
    when 'venue_beer_votes' then (row_data ->> 'user_id')::uuid
    when 'venue_beer_prices' then (row_data ->> 'reported_by')::uuid
  end;
  if who is not null then
    perform public.evaluate_achievements(who);
  end if;
  return null;
end;
$$;

create trigger posts_evaluate_achievements
  after insert or update of verification_level on public.posts
  for each row execute function public.evaluate_achievements_for_row();
create trigger post_tags_evaluate_achievements
  after insert on public.post_tags
  for each row execute function public.evaluate_achievements_for_row();
create trigger venue_beer_votes_evaluate_achievements
  after insert on public.venue_beer_votes
  for each row execute function public.evaluate_achievements_for_row();
create trigger venue_beer_prices_evaluate_achievements
  after insert on public.venue_beer_prices
  for each row execute function public.evaluate_achievements_for_row();

-- ---------- reads ----------

/** Every achievement with whether the user has it and the progress. Others' only if their stats are visible to me. */
create function public.user_achievement_list(user_id uuid)
returns table (code text, metric text, icon text, prestige boolean, threshold int, value int, unlocked_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  m jsonb;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_see_stats(uid, user_achievement_list.user_id) then
    return;
  end if;
  m := public.achievement_metrics(user_achievement_list.user_id);
  return query
  select a.code, a.metric, a.icon, a.prestige, a.threshold,
         least(coalesce((m ->> (a.metric || case when a.prestige then '_verified' else '' end))::int, 0), a.threshold),
         ua.unlocked_at
  from public.achievements a
  left join public.user_achievements ua on ua.code = a.code and ua.user_id = user_achievement_list.user_id
  order by ua.unlocked_at is null, a.sort_order;
end;
$$;

create function public.unseen_achievements()
returns table (code text, icon text, unlocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.code, a.icon, ua.unlocked_at
  from public.user_achievements ua join public.achievements a on a.code = ua.code
  where ua.user_id = (select auth.uid()) and ua.seen_at is null
  order by ua.unlocked_at, a.sort_order;
$$;

create function public.mark_achievements_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.user_achievements set seen_at = now() where user_id = (select auth.uid()) and seen_at is null;
$$;

revoke execute on function public.user_achievement_list(uuid), public.unseen_achievements(), public.mark_achievements_seen()
from public, anon;
grant execute on function public.user_achievement_list(uuid), public.unseen_achievements(), public.mark_achievements_seen()
to authenticated;

-- Users who already posted get their achievements now.
select public.evaluate_achievements(p.id) from public.profiles p where exists (select 1 from public.posts po where po.author_id = p.id);
