import { useInfiniteQuery } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import type { Serving } from '../types';

export const HISTORY_PAGE_SIZE = 30;

export type Named = { id: string; name: string };

export type HistoryFilters = {
  beer?: Named;
  venue?: Named;
  friend?: Named;
  /** ISO date-time: posts drunk from then on. */
  since?: string;
};

export type HistoryItem = {
  id: string;
  beer: Named & { brand: string; imageThumbUrl: string | null };
  serving: Serving;
  consumedAt: string;
  publishToFeed: boolean;
  venue: Named | null;
  photoThumbPath: string | null;
  tagged: Named[];
};

type HistoryRow = {
  id: string;
  beer_id: string;
  beer_name: string;
  beer_brand: string;
  beer_image_thumb_url: string | null;
  serving: string;
  consumed_at: string;
  publish_to_feed: boolean;
  venue_id: string | null;
  venue_name: string | null;
  photo_thumb_path: string | null;
  tagged: { id: string; username: string; display_name: string | null }[] | null;
};

function toItem(r: HistoryRow): HistoryItem {
  return {
    id: r.id,
    beer: { id: r.beer_id, name: r.beer_name, brand: r.beer_brand, imageThumbUrl: r.beer_image_thumb_url },
    serving: r.serving as Serving,
    consumedAt: r.consumed_at,
    publishToFeed: r.publish_to_feed,
    venue: r.venue_id && r.venue_name ? { id: r.venue_id, name: r.venue_name } : null,
    photoThumbPath: r.photo_thumb_path,
    tagged: (r.tagged ?? []).map((p) => ({ id: p.id, name: p.display_name ?? p.username })),
  };
}

type Cursor = { consumedAt: string; id: string };

/** All my posts (published or not), newest drunk first, with filters. */
export function useMyHistory(filters: HistoryFilters) {
  return useInfiniteQuery({
    queryKey: ['posts', 'history', filters.beer?.id, filters.venue?.id, filters.friend?.id, filters.since],
    initialPageParam: null as Cursor | null,
    queryFn: async ({ pageParam }): Promise<HistoryItem[]> => {
      const args: Record<string, string | number> = { max: HISTORY_PAGE_SIZE };
      if (filters.beer) args.beer = filters.beer.id;
      if (filters.venue) args.venue = filters.venue.id;
      if (filters.friend) args.friend = filters.friend.id;
      if (filters.since) args.since = filters.since;
      if (pageParam) {
        args.before_consumed_at = pageParam.consumedAt;
        args.before_id = pageParam.id;
      }
      const { data, error } = await supabase.rpc('my_history', args);
      if (error) throw error;
      return ((data ?? []) as HistoryRow[]).map(toItem);
    },
    getNextPageParam: (page) => {
      const last = page.at(-1);
      return page.length === HISTORY_PAGE_SIZE && last
        ? { consumedAt: last.consumedAt, id: last.id }
        : undefined;
    },
  });
}
