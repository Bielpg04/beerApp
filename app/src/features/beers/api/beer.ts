import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import type { Beer } from '../types';

export const beerKey = (id: string) => ['beer', id] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A beer by id, following merged_into to the final beer; null if it does not exist. */
async function fetchBeer(id: string): Promise<Beer | null> {
  // A link like /beer/abc points to no beer; asking Postgres would fail as a uuid error instead.
  if (!UUID.test(id)) return null;
  const { data: finalId, error: rpcError } = await supabase.rpc('resolve_beer', { beer: id });
  if (rpcError) throw rpcError;
  if (!finalId) return null;

  const { data, error } = await supabase
    .from('beers')
    .select('id, name, brand, abv, country, image_url, style_code, status, brewery:breweries(name, city)')
    .eq('id', finalId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    brand: data.brand,
    abv: data.abv,
    country: data.country,
    imageUrl: data.image_url,
    styleCode: data.style_code,
    brewery: data.brewery ? { name: data.brewery.name, city: data.brewery.city } : null,
    pending: data.status === 'pending',
  };
}

export function useBeer(id: string) {
  return useQuery({ queryKey: beerKey(id), queryFn: () => fetchBeer(id) });
}
