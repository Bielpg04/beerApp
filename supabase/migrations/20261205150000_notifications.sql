-- US-1301 · In-app notifications, created by triggers: friend request and acceptance, reaction,
-- comment and reply, tag, achievement. Never to myself, never across a block; a changed reaction
-- does not notify again within 24 h. Read and marked read only through functions.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('friend_request', 'friend_accepted', 'reaction', 'comment', 'reply', 'tag', 'achievement')),
  actor_id uuid references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  achievement_code text references public.achievements (code) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

create function public.notify(recipient uuid, kind text, actor uuid default null, post uuid default null,
                              comment uuid default null, achievement text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if recipient is null or recipient = actor then
    return;
  end if;
  if actor is not null and public.is_blocked_between(recipient, actor) then
    return;
  end if;
  if kind = 'reaction' and exists (
    select 1 from public.notifications n
    where n.user_id = recipient and n.type = 'reaction' and n.actor_id = actor and n.post_id = post
      and n.created_at > now() - interval '24 hours'
  ) then
    return;
  end if;
  insert into public.notifications (user_id, type, actor_id, post_id, comment_id, achievement_code)
  values (recipient, kind, actor, post, comment, achievement);
end;
$$;

revoke execute on function public.notify(uuid, text, uuid, uuid, uuid, text) from public, anon, authenticated;

create function public.notify_from_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb := to_jsonb(new);
  old_r jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else null end;
  author uuid;
  parent_author uuid;
begin
  if tg_table_name = 'friendships' then
    if tg_op = 'INSERT' and r ->> 'status' = 'pending' then
      perform public.notify(
        case when (r ->> 'requested_by')::uuid = (r ->> 'user_low')::uuid then (r ->> 'user_high')::uuid else (r ->> 'user_low')::uuid end,
        'friend_request', (r ->> 'requested_by')::uuid);
    elsif r ->> 'status' = 'accepted' and coalesce(old_r ->> 'status', '') <> 'accepted' then
      perform public.notify((r ->> 'requested_by')::uuid, 'friend_accepted',
        case when (r ->> 'requested_by')::uuid = (r ->> 'user_low')::uuid then (r ->> 'user_high')::uuid else (r ->> 'user_low')::uuid end);
    end if;
  elsif tg_table_name = 'reactions' then
    select p.author_id into author from public.posts p where p.id = (r ->> 'post_id')::uuid;
    perform public.notify(author, 'reaction', (r ->> 'user_id')::uuid, (r ->> 'post_id')::uuid);
  elsif tg_table_name = 'comments' then
    select p.author_id into author from public.posts p where p.id = (r ->> 'post_id')::uuid;
    perform public.notify(author, 'comment', (r ->> 'author_id')::uuid, (r ->> 'post_id')::uuid, (r ->> 'id')::uuid);
    if r ->> 'parent_id' is not null then
      select c.author_id into parent_author from public.comments c where c.id = (r ->> 'parent_id')::uuid;
      if parent_author is distinct from author then
        perform public.notify(parent_author, 'reply', (r ->> 'author_id')::uuid, (r ->> 'post_id')::uuid, (r ->> 'id')::uuid);
      end if;
    end if;
  elsif tg_table_name = 'post_tags' then
    select p.author_id into author from public.posts p where p.id = (r ->> 'post_id')::uuid;
    perform public.notify((r ->> 'user_id')::uuid, 'tag', author, (r ->> 'post_id')::uuid);
  elsif tg_table_name = 'user_achievements' then
    perform public.notify((r ->> 'user_id')::uuid, 'achievement', null, null, null, r ->> 'code');
  end if;
  return null;
end;
$$;

create trigger friendships_notify after insert or update of status on public.friendships
  for each row execute function public.notify_from_row();
create trigger reactions_notify after insert or update of type on public.reactions
  for each row execute function public.notify_from_row();
create trigger comments_notify after insert on public.comments
  for each row execute function public.notify_from_row();
create trigger post_tags_notify after insert on public.post_tags
  for each row execute function public.notify_from_row();
create trigger user_achievements_notify after insert on public.user_achievements
  for each row execute function public.notify_from_row();

-- ---------- reads ----------

create function public.my_notifications(before timestamptz default null, max int default 30)
returns table (
  id uuid, type text, actor_id uuid, actor_username text, actor_display_name text, actor_avatar_path text,
  post_id uuid, beer_name text, comment_id uuid, achievement_code text, created_at timestamptz, read_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.type, n.actor_id, pr.username::text, pr.display_name, pr.avatar_path,
         n.post_id, b.name, n.comment_id, n.achievement_code, n.created_at, n.read_at
  from public.notifications n
  left join public.profiles pr on pr.id = n.actor_id
  left join public.posts po on po.id = n.post_id
  left join public.beers b on b.id = po.beer_id
  where n.user_id = (select auth.uid())
    and (n.actor_id is null or not public.is_blocked_between((select auth.uid()), n.actor_id))
    and (before is null or n.created_at < before)
  order by n.created_at desc, n.id
  limit least(greatest(coalesce(max, 30), 1), 100);
$$;

create function public.unread_notifications()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.notifications n
  where n.user_id = (select auth.uid()) and n.read_at is null
    and (n.actor_id is null or not public.is_blocked_between((select auth.uid()), n.actor_id));
$$;

/** Marks these notifications (or all, with null) as read. */
create function public.mark_notifications_read(ids uuid[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications n set read_at = now()
  where n.user_id = (select auth.uid()) and n.read_at is null and (ids is null or n.id = any(ids));
$$;

revoke execute on function public.my_notifications(timestamptz, int), public.unread_notifications(),
  public.mark_notifications_read(uuid[])
from public, anon;
grant execute on function public.my_notifications(timestamptz, int), public.unread_notifications(),
  public.mark_notifications_read(uuid[])
to authenticated;
