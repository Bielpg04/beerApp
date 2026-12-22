-- US-203-T1/T2 · Adding a beer that is not in the catalog: pending, visible only to its creator.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b']) x;
update public.profiles p
set username = 'user_' || right(p.id::text, 1), display_name = 'U', birthdate = '1990-01-01', country = 'ES', onboarded_at = now();
insert into public.beers (id, name, name_key, brand, brand_key, source)
values ('beef0000-0000-0000-0000-00000000000a', 'Estrella Damm', 'estrella damm', 'Damm', 'damm', 'off');
insert into public.beer_barcodes (barcode, beer_id) values ('8410793001115', 'beef0000-0000-0000-0000-00000000000a');

create function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select throws_ok($$ select public.create_beer('X', 'Y') $$, '42501', 'not_authenticated', 'a session is required');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000a');
select results_eq(
  $$ select name from public.possible_duplicates('Estrela Dam', 'Damm') $$,
  $$ values ('Estrella Damm'::text) $$,
  'possible duplicates tolerate typos'
);
select set_config('t.beer', public.create_beer('  La Rossa  ', 'Birra Artesana', 6.5, '5601234567892')::text, true);
select results_eq(
  format($$ select name, brand, abv, source, status, created_by from public.beers where id = %L $$, current_setting('t.beer')),
  $$ values ('La Rossa'::text, 'Birra Artesana'::text, 6.50::numeric(4,2), 'user'::text, 'pending'::text, '00000000-0000-0000-0000-00000000000a'::uuid) $$,
  'a pending user beer, trimmed'
);
select is((select beer_id from public.beer_barcodes where barcode = '5601234567892'), current_setting('t.beer')::uuid,
          'with its barcode');
select is((select count(*)::int from public.search_beers('rossa')), 1, 'its creator finds it');
select lives_ok(format($$ select public.create_post(%L, 'tap') $$, current_setting('t.beer')), 'and can log it');
select throws_ok($$ select public.create_beer('Nova', 'Marca', null, '8410793001115') $$,
                 'P0001', 'barcode_taken', 'a barcode already in the catalog is refused');
select throws_ok($$ select public.create_beer('Nova', 'Marca', null, '123') $$,
                 'P0001', 'invalid_barcode', 'barcodes must be valid');
select throws_ok($$ select public.create_beer(' ', 'Marca') $$, 'P0001', 'invalid_name', 'a name is needed');
select throws_ok($$ select public.create_beer('Nova', repeat('x', 101)) $$, 'P0001', 'invalid_brand', 'brands up to 100');
select throws_ok($$ select public.create_beer('Nova', 'Marca', 80) $$, 'P0001', 'invalid_abv', 'abv 0–70');

reset role;
insert into public.beers (name, name_key, brand, brand_key, source, status, created_by)
select 'P' || n, 'p' || n, 'M', 'm', 'user', 'pending', '00000000-0000-0000-0000-00000000000a' from generate_series(1, 19) n;
set local role authenticated;
select throws_ok($$ select public.create_beer('Una més', 'Marca') $$, 'P0001', 'too_many_pending', 'at most 20 pending beers');

select pg_temp.login_as('00000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.search_beers('rossa')), 0, 'nobody else finds a pending beer');
select is_empty(format($$ select * from public.beers where id = %L $$, current_setting('t.beer')), 'nor reads it');

select * from finish();
rollback;
