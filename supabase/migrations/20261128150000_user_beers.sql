-- US-203-T1/T2 · A beer that is not in the catalog can be added by a user. It stays pending:
-- only its creator sees it (existing RLS on beers) and can log it, until it is reviewed (T3).

/** Approved beers that look like the one being typed (all words, or similar by trigram). */
create function public.possible_duplicates(name text, brand text default '')
returns table (id uuid, name text, brand text, image_thumb_url text)
language sql
stable
set search_path = ''
as $$
  with q as (
    select lower(public.f_unaccent(trim(coalesce(possible_duplicates.brand, '') || ' ' || possible_duplicates.name))) as full_text,
           lower(public.f_unaccent(trim(possible_duplicates.name))) as name_text
  ),
  candidates as (
    select s.id, 2.0 as score from public.search_beers(coalesce(possible_duplicates.brand, '') || ' ' || possible_duplicates.name, 5) s
    union all
    select b.id, extensions.similarity(lower(public.f_unaccent(b.brand || ' ' || b.name)), q.full_text)
    from public.beers b, q
    where b.merged_into is null and b.status = 'approved' and char_length(q.name_text) >= 3
      and public.f_unaccent(lower(b.name)) operator(extensions.%) q.name_text
  )
  select b.id, b.name, b.brand, b.image_thumb_url
  from (select c.id, max(c.score) as score from candidates c group by c.id) c
  join public.beers b on b.id = c.id and b.status = 'approved'
  order by c.score desc, char_length(b.name), b.id
  limit 5;
$$;

revoke execute on function public.possible_duplicates(text, text) from public, anon;
grant execute on function public.possible_duplicates(text, text) to authenticated;

create function public.create_beer(name text, brand text, abv numeric default null, barcode text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean_name text := trim(regexp_replace(coalesce(create_beer.name, ''), '\s+', ' ', 'g'));
  clean_brand text := trim(regexp_replace(coalesce(create_beer.brand, ''), '\s+', ' ', 'g'));
  code text := nullif(trim(coalesce(create_beer.barcode, '')), '');
  gtin text;
  new_id uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if char_length(clean_name) not between 1 and 100 then
    raise exception 'invalid_name' using errcode = 'P0001';
  end if;
  if char_length(clean_brand) not between 1 and 100 then
    raise exception 'invalid_brand' using errcode = 'P0001';
  end if;
  if create_beer.abv is not null and create_beer.abv not between 0 and 70 then
    raise exception 'invalid_abv' using errcode = 'P0001';
  end if;
  if code is not null then
    gtin := public.normalize_gtin(code);
    if gtin is null then
      raise exception 'invalid_barcode' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.beer_barcodes bc where bc.barcode = gtin) then
      raise exception 'barcode_taken' using errcode = 'P0001';
    end if;
  end if;
  if (select count(*) from public.beers b where b.created_by = uid and b.status = 'pending') >= 20 then
    raise exception 'too_many_pending' using errcode = 'P0001';
  end if;

  insert into public.beers (name, name_key, brand, brand_key, abv, source, status, created_by)
  values (
    clean_name, lower(public.f_unaccent(clean_name)), clean_brand, lower(public.f_unaccent(clean_brand)),
    create_beer.abv, 'user', 'pending', uid
  )
  returning id into new_id;

  if gtin is not null then
    insert into public.beer_barcodes (barcode, beer_id) values (gtin, new_id);
  end if;
  return new_id;
end;
$$;

revoke execute on function public.create_beer(text, text, numeric, text) from public, anon;
grant execute on function public.create_beer(text, text, numeric, text) to authenticated;
