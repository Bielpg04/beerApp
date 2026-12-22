import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

export type NewBeer = { name: string; brand: string; abv: number | null; barcode: string | null };
export type Duplicate = { id: string; name: string; brand: string; imageThumbUrl: string | null };

/** Approved beers that look like the one being typed (already debounced). */
export function usePossibleDuplicates(name: string, brand: string) {
  const enabled = name.trim().length >= 3;
  return useQuery({
    queryKey: ['beers', 'duplicates', name.trim(), brand.trim()],
    enabled,
    queryFn: async (): Promise<Duplicate[]> => {
      const { data, error } = await supabase.rpc('possible_duplicates', {
        name: name.trim(),
        brand: brand.trim(),
      });
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        brand: row.brand,
        imageThumbUrl: row.image_thumb_url,
      }));
    },
  });
}

/** Adds a beer to the catalog as pending; resolves to its id. Errors carry the server's message. */
export function useCreateBeer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (beer: NewBeer): Promise<string> => {
      const args: { name: string; brand: string; abv?: number; barcode?: string } = {
        name: beer.name.trim(),
        brand: beer.brand.trim(),
      };
      if (beer.abv !== null) args.abv = beer.abv;
      if (beer.barcode) args.barcode = beer.barcode.trim();
      const { data, error } = await supabase.rpc('create_beer', args);
      if (error || !data) throw new Error(error?.message ?? 'create_failed');
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['beers'] }),
  });
}
