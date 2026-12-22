-- US-901/902 · Verification computed on the server.
-- verified: photo taken with the app's camera (a one-time capture token asked when the camera
-- opens, valid 30 minutes), posted fresh (not retroactive), within 150 m of the venue if there is
-- one, and format evidence: a scanned barcode of that beer for bottle/can, tap mode for draught.
-- partial: in-app photo but something else missing. unverified: gallery, no photo or retroactive.
-- The photo position is not stored, only the distance to the venue. A modified client can still
-- fake a capture (no device attestation): this raises the bar, it is not proof.

create table public.capture_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  mode text not null check (mode in ('tap', 'barcode')),
  created_at timestamptz not null default now(),
  used_at timestamptz
);

create index capture_tokens_user_idx on public.capture_tokens (user_id, created_at desc);

alter table public.capture_tokens enable row level security;
revoke all on public.capture_tokens from anon, authenticated;

alter table public.posts add column verification jsonb not null default '{}'::jsonb;
alter table public.post_photos add column taken_in_app boolean not null default false;

comment on column public.posts.verification is 'What the verification found: in_app, fresh, near_venue, format_evidence, distance_m.';

/** The camera opens: a one-time token that proves the next photo was taken in the app. */
create function public.start_capture(mode text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if start_capture.mode is null or start_capture.mode not in ('tap', 'barcode') then
    raise exception 'invalid_mode' using errcode = 'P0001';
  end if;
  if (select count(*) from public.capture_tokens t where t.user_id = uid and t.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_many_captures' using errcode = 'P0001';
  end if;
  delete from public.capture_tokens t where t.user_id = uid and t.created_at < now() - interval '1 day';
  insert into public.capture_tokens (user_id, mode) values (uid, start_capture.mode) returning id into new_id;
  return new_id;
end;
$$;

revoke execute on function public.start_capture(text) from public, anon;
grant execute on function public.start_capture(text) to authenticated;

create function public.counts_for_prestige(level text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select level = 'verified';
$$;

-- ---------- create_post: verification ----------

drop function public.create_post(uuid, text, int, text, jsonb, timestamptz, boolean, uuid[], uuid);

create function public.create_post(
  beer_id uuid,
  serving text,
  volume_ml int default null,
  caption text default null,
  photo jsonb default null,
  consumed_at timestamptz default null,
  publish_to_feed boolean default null,
  tagged_user_ids uuid[] default '{}',
  venue_id uuid default null,
  capture_token uuid default null,
  scanned_barcode text default null,
  lat double precision default null,
  lng double precision default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  final_beer uuid;
  clean_caption text := nullif(trim(create_post.caption), '');
  photo_path text := photo ->> 'path';
  photo_thumb text := photo ->> 'thumbPath';
  drunk_at timestamptz := coalesce(create_post.consumed_at, now());
  new_id uuid;
  capture public.capture_tokens%rowtype;
  in_app boolean := false;
  fresh boolean;
  near_venue boolean := true;
  format_ok boolean;
  distance double precision;
  final_code text;
  tags uuid[] := array(select distinct t from unnest(coalesce(create_post.tagged_user_ids, '{}')) t);
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = uid and p.onboarded_at is not null) then
    raise exception 'not_onboarded' using errcode = 'P0001';
  end if;

  final_beer := public.resolve_beer(create_post.beer_id);
  if final_beer is null or not exists (
    select 1 from public.beers b
    where b.id = final_beer and (b.status = 'approved' or b.created_by = uid)
  ) then
    raise exception 'beer_not_found' using errcode = 'P0001';
  end if;

  if create_post.serving is null or create_post.serving not in ('tap', 'bottle', 'can') then
    raise exception 'invalid_serving' using errcode = 'P0001';
  end if;
  if create_post.volume_ml is not null and create_post.volume_ml not between 50 and 5000 then
    raise exception 'invalid_volume' using errcode = 'P0001';
  end if;
  if char_length(clean_caption) > 500 then
    raise exception 'invalid_caption' using errcode = 'P0001';
  end if;

  -- A few minutes of tolerance for phones whose clock runs ahead.
  if drunk_at > now() + interval '5 minutes' then
    raise exception 'consumed_in_future' using errcode = 'P0001';
  end if;
  if drunk_at < '2000-01-01T00:00:00Z'::timestamptz then
    raise exception 'consumed_too_old' using errcode = 'P0001';
  end if;

  if photo is not null then
    if coalesce(photo ->> 'source', '') not in ('camera', 'library')
       or coalesce((photo ->> 'width')::int, 0) <= 0
       or coalesce((photo ->> 'height')::int, 0) <= 0 then
      raise exception 'invalid_photo' using errcode = 'P0001';
    end if;
    if (
      select count(*) from storage.objects o
      where o.bucket_id = 'post-photos'
        and o.name in (photo_path, photo_thumb)
        and o.owner_id = uid::text
        and (storage.foldername(o.name))[1] = uid::text
    ) <> 2 or photo_path = photo_thumb then
      raise exception 'photo_not_found' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.post_photos pp
      where pp.path in (photo_path, photo_thumb) or pp.thumb_path in (photo_path, photo_thumb)
    ) then
      raise exception 'photo_in_use' using errcode = 'P0001';
    end if;
  end if;

  if create_post.venue_id is not null and not exists (select 1 from public.venues v where v.id = create_post.venue_id) then
    raise exception 'venue_not_found' using errcode = 'P0001';
  end if;

  if cardinality(tags) > 10 then
    raise exception 'too_many_tags' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(tags) t
    where t = uid or not public.are_friends(uid, t) or public.is_blocked_between(uid, t)
  ) then
    raise exception 'invalid_tag' using errcode = 'P0001';
  end if;

  if create_post.capture_token is not null then
    select * into capture from public.capture_tokens t where t.id = create_post.capture_token for update;
    if found and capture.user_id = uid and capture.used_at is not null then
      raise exception 'capture_used' using errcode = 'P0001';
    end if;
    in_app := found and capture.user_id = uid and capture.created_at > now() - interval '30 minutes'
              and photo is not null;
    if found and capture.user_id = uid then
      update public.capture_tokens set used_at = now() where id = capture.id;
    end if;
  end if;

  insert into public.posts (
    author_id, beer_id, venue_id, serving, volume_ml, caption, consumed_at, is_retroactive, publish_to_feed
  )
  values (
    uid, final_beer, create_post.venue_id, create_post.serving, create_post.volume_ml, clean_caption, drunk_at,
    drunk_at < now() - interval '1 hour',
    coalesce(create_post.publish_to_feed, drunk_at >= now() - interval '48 hours')
  )
  returning id into new_id;

  if photo is not null then
    insert into public.post_photos (post_id, path, thumb_path, source, exif_taken_at, width, height)
    values (
      new_id, photo_path, photo_thumb, photo ->> 'source',
      nullif(photo ->> 'exifTakenAt', '')::timestamptz,
      (photo ->> 'width')::int, (photo ->> 'height')::int
    );
  end if;

  -- ---------- verification (US-901/902) ----------
  fresh := in_app and drunk_at >= capture.created_at - interval '5 minutes'
           and not (drunk_at < now() - interval '1 hour');
  if create_post.venue_id is not null then
    if create_post.lat is not null and create_post.lng is not null then
      select extensions.st_distance(v.location, extensions.st_point(create_post.lng, create_post.lat)::extensions.geography)
      into distance from public.venues v where v.id = create_post.venue_id;
      near_venue := distance <= 150;
    else
      near_venue := false;
    end if;
  end if;
  if create_post.serving = 'tap' then
    format_ok := in_app and capture.mode = 'tap';
  else
    final_code := public.normalize_gtin(create_post.scanned_barcode);
    format_ok := final_code is not null and exists (
      select 1 from public.beer_barcodes bc
      where bc.barcode = final_code
        and public.resolve_beer(bc.beer_id) = final_beer
    );
  end if;
  update public.posts p
     set verification_level = case
           when not in_app or not fresh then 'unverified'
           when near_venue and format_ok then 'verified'
           else 'partial'
         end,
         verification = jsonb_strip_nulls(jsonb_build_object(
           'in_app', in_app, 'fresh', coalesce(fresh, false), 'near_venue', near_venue,
           'format_evidence', coalesce(format_ok, false), 'distance_m', round(distance::numeric)
         ))
   where p.id = new_id;
  if in_app then
    update public.post_photos set taken_in_app = true where post_id = new_id;
  end if;

  insert into public.post_tags (post_id, user_id)
  select new_id, t from unnest(tags) t;

  return new_id;
end;
$$;


revoke execute on function public.create_post(uuid, text, int, text, jsonb, timestamptz, boolean, uuid[], uuid, uuid, text, double precision, double precision) from public, anon;
grant execute on function public.create_post(uuid, text, int, text, jsonb, timestamptz, boolean, uuid[], uuid, uuid, text, double precision, double precision) to authenticated;

-- ---------- update_post: changing the serving drops the verification ----------

create or replace function public.update_post(
  post_id uuid,
  serving text,
  volume_ml int,
  caption text,
  consumed_at timestamptz,
  publish_to_feed boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  post public.posts;
  clean_caption text := nullif(trim(update_post.caption), '');
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into post from public.posts p where p.id = update_post.post_id and p.author_id = uid for update;
  if not found then
    raise exception 'post_not_found' using errcode = 'P0001';
  end if;

  if update_post.serving is null or update_post.serving not in ('tap', 'bottle', 'can') then
    raise exception 'invalid_serving' using errcode = 'P0001';
  end if;
  if update_post.volume_ml is not null and update_post.volume_ml not between 50 and 5000 then
    raise exception 'invalid_volume' using errcode = 'P0001';
  end if;
  if char_length(clean_caption) > 500 then
    raise exception 'invalid_caption' using errcode = 'P0001';
  end if;
  if update_post.consumed_at is null or update_post.consumed_at > now() + interval '5 minutes' then
    raise exception 'consumed_in_future' using errcode = 'P0001';
  end if;
  if update_post.consumed_at < '2000-01-01T00:00:00Z'::timestamptz then
    raise exception 'consumed_too_old' using errcode = 'P0001';
  end if;
  if post.verification_level = 'verified' and update_post.consumed_at is distinct from post.consumed_at then
    raise exception 'locked_by_verification' using errcode = 'P0001';
  end if;

  update public.posts p
  set serving = update_post.serving,
      volume_ml = update_post.volume_ml,
      caption = clean_caption,
      consumed_at = update_post.consumed_at,
      publish_to_feed = coalesce(update_post.publish_to_feed, p.publish_to_feed),
      is_retroactive = p.is_retroactive or update_post.consumed_at < p.created_at - interval '1 hour',
      -- the format evidence was for the old serving
      verification_level = case when update_post.serving is distinct from p.serving then 'unverified' else p.verification_level end,
      verification = case when update_post.serving is distinct from p.serving
                           then p.verification || '{"format_evidence": false, "edited": true}'::jsonb
                           else p.verification end
  where p.id = post.id;
end;
$$;

