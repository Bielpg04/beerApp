-- US-205-T1 · On a beer's page: how many times I drank it and which friends did.
-- Counts the beer and every duplicate merged into it (or, asking for a duplicate, its final beer).

create function public.beer_history(beer_id uuid)
returns table (my_count int, friends jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  final_id uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  with recursive up as (
    select b.id, b.merged_into from public.beers b where b.id = beer_history.beer_id
    union all
    select b.id, b.merged_into from public.beers b join up on b.id = up.merged_into
  )
  select up.id into final_id from up where up.merged_into is null limit 1;

  return query
  with recursive family as (
    select final_id as id
    union
    select b.id from public.beers b join family f on b.merged_into = f.id
  ),
  friend_counts as (
    select po.author_id, count(*)::int as n
    from public.posts po
    where po.beer_id in (select id from family)
      and po.author_id <> uid
      and public.are_friends(uid, po.author_id)
      and public.can_see_post(po.author_id, po.publish_to_feed)
    group by po.author_id
  )
  select
    (select count(*)::int from public.posts po where po.author_id = uid and po.beer_id in (select id from family)),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pr.id, 'username', pr.username, 'display_name', pr.display_name,
        'avatar_path', pr.avatar_path, 'count', fc.n
      ) order by fc.n desc, pr.username)
      from (select * from friend_counts order by n desc limit 20) fc
      join public.profiles pr on pr.id = fc.author_id
    ), '[]'::jsonb);
end;
$$;

revoke execute on function public.beer_history(uuid) from public, anon;
grant execute on function public.beer_history(uuid) to authenticated;
