-- US-1403 · GDPR access/portability: everything I have put in the app, as one JSON document.
-- (US-1402, deleting the account, needs no migration: every table cascades from profiles, and
-- what I proposed to the shared catalog stays without author.)

create function public.export_my_data()
returns jsonb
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
  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = uid),
    'posts', coalesce((
      select jsonb_agg(to_jsonb(po) || jsonb_build_object(
               'beer', b.name, 'brand', b.brand, 'venue', v.name,
               'photos', (select coalesce(jsonb_agg(to_jsonb(ph) - 'post_id'), '[]') from public.post_photos ph where ph.post_id = po.id),
               'tagged_user_ids', (select coalesce(jsonb_agg(t.user_id), '[]') from public.post_tags t where t.post_id = po.id))
             order by po.consumed_at)
      from public.posts po
      join public.beers b on b.id = po.beer_id
      left join public.venues v on v.id = po.venue_id
      where po.author_id = uid), '[]'),
    'comments', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.comments c where c.author_id = uid), '[]'),
    'reactions', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from public.reactions r where r.user_id = uid), '[]'),
    'tagged_in', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at) from public.post_tags t where t.user_id = uid), '[]'),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
               'user_id', case when f.user_low = uid then f.user_high else f.user_low end,
               'username', pr.username, 'status', f.status, 'since', coalesce(f.accepted_at, f.created_at))
             order by f.created_at)
      from public.friendships f
      join public.profiles pr on pr.id = case when f.user_low = uid then f.user_high else f.user_low end
      where uid in (f.user_low, f.user_high)), '[]'),
    'blocks', coalesce((select jsonb_agg(to_jsonb(bl) order by bl.created_at) from public.blocks bl where bl.blocker_id = uid), '[]'),
    'menu_votes', coalesce((select jsonb_agg(to_jsonb(vo) order by vo.voted_at) from public.venue_beer_votes vo where vo.user_id = uid), '[]'),
    'prices', coalesce((select jsonb_agg(to_jsonb(pr) order by pr.reported_at) from public.venue_beer_prices pr where pr.reported_by = uid), '[]'),
    'proposed_beers', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'brand', b.brand, 'status', b.status, 'created_at', b.created_at) order by b.created_at)
                                from public.beers b where b.created_by = uid), '[]'),
    'achievements', coalesce((select jsonb_agg(to_jsonb(ua) - 'user_id' order by ua.unlocked_at) from public.user_achievements ua where ua.user_id = uid), '[]'),
    'notifications', coalesce((select jsonb_agg(to_jsonb(n) - 'user_id' order by n.created_at) from public.notifications n where n.user_id = uid), '[]'),
    'notification_preferences', coalesce((select jsonb_agg(to_jsonb(np) - 'user_id') from public.notification_preferences np where np.user_id = uid), '[]'),
    'push_devices', coalesce((select jsonb_agg(jsonb_build_object('platform', t.platform, 'language', t.language, 'updated_at', t.updated_at)) from public.push_tokens t where t.user_id = uid), '[]'),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) - 'reporter_id' - 'resolved_by' order by r.created_at) from public.reports r where r.reporter_id = uid), '[]')
  );
end;
$$;

revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
