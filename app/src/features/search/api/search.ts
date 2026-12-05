import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

export type SearchScope = 'all' | 'people' | 'beers';

export type SearchResult = {
  kind: 'person' | 'beer';
  id: string;
  title: string;
  subtitle: string;
  image: string | null;
  relationship: 'self' | 'none' | 'outgoing' | 'incoming' | 'friends' | 'blocked' | null;
};

/** People and beers matching `q` (already debounced); off below 2 characters. */
export function useSearch(q: string, scope: SearchScope) {
  const term = q.trim();
  return useQuery({
    queryKey: ['search', scope, term],
    enabled: term.replace('@', '').length >= 2,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<SearchResult[]> => {
      const { data, error } = await supabase.rpc('search', { q: term, scope });
      if (error) throw error;
      return (data ?? []) as SearchResult[];
    },
  });
}
