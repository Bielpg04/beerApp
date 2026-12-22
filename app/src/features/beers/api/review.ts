import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

export type PendingBeer = {
  id: string;
  name: string;
  brand: string;
  abv: number | null;
  barcodes: string[];
  createdBy: string | null;
  postCount: number;
};

export const pendingBeersKey = ['beers', 'pending'] as const;

export function useAmIAdmin() {
  return useQuery({
    queryKey: ['beers', 'am-i-admin'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('am_i_admin');
      if (error) throw error;
      return data === true;
    },
  });
}

export function usePendingBeers() {
  return useQuery({
    queryKey: pendingBeersKey,
    queryFn: async (): Promise<PendingBeer[]> => {
      const { data, error } = await supabase.rpc('pending_beers');
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        brand: row.brand,
        abv: row.abv,
        barcodes: row.barcodes ?? [],
        createdBy: row.created_by_username,
        postCount: row.post_count,
      }));
    },
  });
}

export type Review =
  { beer: string; action: 'approve' | 'reject' } | { beer: string; action: 'merge'; mergeInto: string };

export function useReviewBeer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (review: Review) => {
      const args =
        review.action === 'merge'
          ? { beer: review.beer, action: review.action, merge_into: review.mergeInto }
          : { beer: review.beer, action: review.action };
      const { error } = await supabase.rpc('review_beer', args);
      if (error) throw new Error(error.message);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['beers'] }),
  });
}
