-- US-1401 · Reporting posts, comments and users (App Store guideline 1.2). Only what I can see,
-- never my own; one open report per person and target. Admins list them grouped by target and
-- dismiss them or delete the post or comment.

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'user')),
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('spam', 'offensive', 'inappropriate', 'other')),
  details text check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now(),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  check (num_nonnulls(post_id, comment_id, user_id) = 1),
  check ((target_type = 'post') = (post_id is not null)),
  check ((target_type = 'comment') = (comment_id is not null)),
  check ((target_type = 'user') = (user_id is not null))
);

create unique index reports_one_open on public.reports
  (reporter_id, target_type, coalesce(post_id, comment_id, user_id)) where status = 'open';
create index reports_open_idx on public.reports (created_at) where status = 'open';

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

create function public.report_content(target_type text, target_id uuid, reason text, details text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  owner uuid;
  visible boolean;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if report_content.reason is null or report_content.reason not in ('spam', 'offensive', 'inappropriate', 'other') then
    raise exception 'invalid_reason' using errcode = 'P0001';
  end if;
  if char_length(report_content.details) > 500 then
    raise exception 'details_too_long' using errcode = 'P0001';
  end if;

  if report_content.target_type = 'post' then
    select p.author_id, public.can_see_post(p.author_id, p.publish_to_feed) into owner, visible
    from public.posts p where p.id = target_id;
  elsif report_content.target_type = 'comment' then
    select c.author_id, public.comment_visible_to(c.id, uid)
             and public.can_see_post(p.author_id, p.publish_to_feed)
    into owner, visible
    from public.comments c join public.posts p on p.id = c.post_id where c.id = target_id;
  elsif report_content.target_type = 'user' then
    select pr.id, pr.onboarded_at is not null and not public.is_blocked_between(uid, pr.id) into owner, visible
    from public.profiles pr where pr.id = target_id;
  else
    raise exception 'invalid_target' using errcode = 'P0001';
  end if;

  if owner = uid then
    raise exception 'cannot_report_self' using errcode = 'P0001';
  end if;
  if owner is null or not coalesce(visible, false) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  insert into public.reports (reporter_id, target_type, post_id, comment_id, user_id, reason, details)
  values (uid, report_content.target_type,
          case when report_content.target_type = 'post' then target_id end,
          case when report_content.target_type = 'comment' then target_id end,
          case when report_content.target_type = 'user' then target_id end,
          report_content.reason, nullif(btrim(report_content.details), ''))
  on conflict do nothing;
end;
$$;

/** For admins: open reports grouped by what was reported, most reported first. */
create function public.open_reports()
returns table (
  target_type text, target_id uuid, reports int, reasons text[], details text[], first_reported_at timestamptz,
  author_id uuid, author_username text, content text, beer_name text, post_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.am_i_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return query
  select r.target_type, coalesce(r.post_id, r.comment_id, r.user_id),
         count(*)::int,
         array_agg(distinct r.reason order by r.reason),
         array_remove(array_agg(r.details order by r.created_at), null),
         min(r.created_at),
         coalesce(po.author_id, co.author_id, r.user_id),
         au.username::text,
         coalesce(po.caption, co.body, au.bio),
         b.name,
         coalesce(po.id, co.post_id)
  from public.reports r
  left join public.posts po on po.id = r.post_id
  left join public.comments co on co.id = r.comment_id
  left join public.profiles au on au.id = coalesce(po.author_id, co.author_id, r.user_id)
  left join public.beers b on b.id = po.beer_id
  where r.status = 'open'
  group by r.target_type, coalesce(r.post_id, r.comment_id, r.user_id), po.author_id, co.author_id, r.user_id,
           au.username, po.caption, co.body, au.bio, b.name, po.id, co.post_id
  order by count(*) desc, min(r.created_at);
end;
$$;

/** For admins: closes every open report of a target; 'delete' also deletes the post or comment. */
create function public.resolve_report(target_type text, target_id uuid, action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.am_i_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if action not in ('dismiss', 'delete') or (action = 'delete' and resolve_report.target_type = 'user') then
    raise exception 'invalid_action' using errcode = 'P0001';
  end if;

  update public.reports r
  set status = case when action = 'delete' then 'actioned' else 'dismissed' end,
      resolved_by = auth.uid(), resolved_at = now()
  where r.status = 'open' and r.target_type = resolve_report.target_type
    and coalesce(r.post_id, r.comment_id, r.user_id) = target_id;

  if action = 'delete' and resolve_report.target_type = 'post' then
    delete from public.posts p where p.id = target_id;
  elsif action = 'delete' and resolve_report.target_type = 'comment' then
    delete from public.comments c where c.id = target_id;
  end if;
end;
$$;

revoke execute on function public.report_content(text, uuid, text, text), public.open_reports(),
  public.resolve_report(text, uuid, text)
from public, anon;
grant execute on function public.report_content(text, uuid, text, text), public.open_reports(),
  public.resolve_report(text, uuid, text)
to authenticated;
