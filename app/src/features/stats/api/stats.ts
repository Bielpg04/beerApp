import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

export type Counted = { id: string; name: string; count: number };

export type UserStats = {
  posts: number;
  unique_beers: number;
  liters: number;
  countries: number;
  styles: number;
  breweries: number;
  venues: number;
  days: Record<string, number>;
  longest_streak: number;
  current_streak: number;
  weekdays: Record<string, number>;
  hours: Record<string, number>;
  top_beers: (Counted & { brand: string })[];
  top_venues: Counted[];
  companion: { id: string; username: string; display_name: string | null; count: number } | null;
  visited_venues: (Counted & { lng: number; lat: number })[];
};

export type Dimension = 'total' | 'country' | 'brewery' | 'style';
export type Progress = { key: string; label: string; drunk: number; total: number };

function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';
  } catch {
    return 'Europe/Madrid';
  }
}

/** Someone's stats as I may see them; null when they are private to me. */
export function useUserStats(userId: string) {
  return useQuery({
    queryKey: ['posts', 'stats', userId],
    queryFn: async (): Promise<UserStats | null> => {
      const { data, error } = await supabase.rpc('get_user_stats', { user_id: userId, tz: timeZone() });
      if (error) throw error;
      return (data as UserStats | null) ?? null;
    },
  });
}

export function useCatalogProgress(userId: string, dimension: Dimension) {
  return useQuery({
    queryKey: ['posts', 'catalog-progress', userId, dimension],
    queryFn: async (): Promise<Progress[]> => {
      const { data, error } = await supabase.rpc('catalog_progress', { user_id: userId, dimension });
      if (error) throw error;
      return (data ?? []) as Progress[];
    },
  });
}

export function useGroupBeers(userId: string, dimension: Exclude<Dimension, 'total'>, key: string) {
  return useQuery({
    queryKey: ['posts', 'catalog-group', userId, dimension, key],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('catalog_group_beers', { user_id: userId, dimension, key });
      if (error) throw error;
      return (data ?? []) as { id: string; name: string; brand: string; drunk: boolean }[];
    },
  });
}
