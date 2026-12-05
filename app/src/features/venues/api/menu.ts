import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import { venuesKey } from './venues';

export type Serving = 'tap' | 'bottle' | 'can';

export type MenuItem = {
  beerId: string;
  beerName: string;
  serving: Serving;
  yesVotes: number;
  noVotes: number;
  myVote: boolean | null;
  medianPrice: number | null;
  currency: string | null;
  volumeMl: number | null;
  priceUpdatedAt: string | null;
  lastConfirmedAt: string | null;
};

export type MenuRow = {
  beer_id: string;
  beer_name: string;
  serving: string;
  yes_votes: number;
  no_votes: number;
  my_vote: boolean | null;
  median_price: number | null;
  currency: string | null;
  volume_ml: number | null;
  price_updated_at: string | null;
  last_confirmed_at: string | null;
};

export function toMenuItem(row: MenuRow): MenuItem {
  return {
    beerId: row.beer_id,
    beerName: row.beer_name,
    serving: row.serving as Serving,
    yesVotes: row.yes_votes,
    noVotes: row.no_votes,
    myVote: row.my_vote,
    medianPrice: row.median_price === null ? null : Number(row.median_price),
    currency: row.currency,
    volumeMl: row.volume_ml,
    priceUpdatedAt: row.price_updated_at,
    lastConfirmedAt: row.last_confirmed_at,
  };
}

export function useVenueMenu(venueId: string) {
  return useQuery({
    queryKey: [...venuesKey, 'menu', venueId],
    queryFn: async (): Promise<MenuItem[]> => {
      const { data, error } = await supabase.rpc('venue_menu', { venue_id: venueId });
      if (error) throw error;
      return ((data ?? []) as MenuRow[]).map(toMenuItem);
    },
  });
}

/** "They have it" or "not any more". */
export function useReportVenueBeer(venueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (vote: { beerId: string; serving: Serving; available: boolean }) => {
      const { error } = await supabase.rpc('report_venue_beer', {
        venue_id: venueId,
        beer_id: vote.beerId,
        serving: vote.serving,
        available: vote.available,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: venuesKey }),
  });
}

export function useReportPrice(venueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (p: { beerId: string; serving: Serving; price: number; currency: string }) => {
      const { error } = await supabase.rpc('report_price', {
        venue_id: venueId,
        beer_id: p.beerId,
        serving: p.serving,
        price: p.price,
        currency: p.currency,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: venuesKey }),
  });
}

export function formatPrice(amount: number, currency: string, language: string): string {
  try {
    return new Intl.NumberFormat(language, { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}
