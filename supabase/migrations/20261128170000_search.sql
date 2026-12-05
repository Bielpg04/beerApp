-- US-1001-T1 · Unified search of people and beers, tolerant to typos and accents (pg_trgm +
-- unaccent). Owner rights because profiles are private; beers are filtered as their RLS does.

create index profiles_username_trgm_idx
  on public.profiles using gin (lower(username::text) extensions.gin_trgm_ops);
create index profiles_display_name_trgm_idx
  on public.profiles using gin (public.f_unaccent(lower(display_name)) extensions.gin_trgm_ops);

create function public.search(q text, scope text default 'all', max int default 20)
returns table (kind text, id uuid, title text, subtitle text, image text, relationship text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  term text := lower(public.f_unaccent(trim(regexp_replace(coalesce(q, ''), '\s+', ' ', 'g'))));
  handle text := replace(term, '@', '');
  pattern text;
  lim int := least(greatest(coalesce(max, 20), 1), 50);
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if char_length(handle) < 2 then
    return;
  end if;
  pattern := replace(replace(replace(handle, '\', '\\'), '%', '\%'), '_', '\_') || '%';

  if search.scope in ('all', 'people') then
    return query
    select 'person', p.id, coalesce(p.display_name, p.username::text), '@' || p.username::text, p.avatar_path,
      case
        when f.status = 'accepted' then 'friends'
        when f.status = 'pending' and f.requested_by = uid then 'outgoing'
        when f.status = 'pending' then 'incoming'
        else 'none'
      end
    from public.profiles p
    left join public.friendships f on f.user_low = least(p.id, uid) and f.user_high = greatest(p.id, uid)
    cross join lateral (
      select greatest(
        case when lower(p.username::text) = handle then 3.0 when lower(p.username::text) like pattern escape '\' then 2.0 else 0 end,
        extensions.similarity(lower(p.username::text), handle),
        extensions.similarity(public.f_unaccent(lower(coalesce(p.display_name, ''))), term),
        extensions.word_similarity(term, public.f_unaccent(lower(coalesce(p.display_name, ''))))
      ) as score
    ) s
    where p.onboarded_at is not null and p.id <> uid
      and not public.is_blocked_between(uid, p.id)
      and s.score >= 0.25
    order by s.score desc, p.username
    limit lim;
  end if;

  if search.scope in ('all', 'beers') then
    return query
    with exact as (
      select sb.id, row_number() over () as rank from public.search_beers(q, lim) sb
    ),
    fuzzy as (
      select b.id, greatest(
        extensions.similarity(lower(public.f_unaccent(b.brand || ' ' || b.name)), term),
        extensions.similarity(lower(public.f_unaccent(b.name)), term)
      ) as score
      from public.beers b
      where b.merged_into is null and (b.status = 'approved' or b.created_by = uid)
        and (
          public.f_unaccent(lower(b.name)) operator(extensions.%) term
          or lower(public.f_unaccent(b.brand || ' ' || b.name)) operator(extensions.%) term
        )
    ),
    ranked as (
      select e.id, 10.0 - e.rank * 0.01 as score from exact e
      union all
      select f.id, f.score from fuzzy f where f.score >= 0.3
    )
    select 'beer', b.id, b.name, b.brand, b.image_thumb_url, null::text
    from (select r.id, max(r.score) as score from ranked r group by r.id) r
    join public.beers b on b.id = r.id and (b.status = 'approved' or b.created_by = uid)
    order by r.score desc, char_length(b.name), b.id
    limit lim;
  end if;
end;
$$;

revoke execute on function public.search(text, text, int) from public, anon;
grant execute on function public.search(text, text, int) to authenticated;
