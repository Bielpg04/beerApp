import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import type { Position } from '../lib/location';
import { toMenuItem, type MenuItem, type MenuRow } from './menu';
import type { VenueKind } from './venues';

export type VenueDetails = {
  id: string;
  name: string;
  kind: VenueKind;
  address: string | null;
  city: string | null;
  lng: number;
  lat: number;
  menu: MenuItem[];
  friendPosts: { id: string; beerName: string; authorName: string; createdAt: string }[];
};

type FriendPostRow = {
  id: string;
  beer_name: string;
  author_username: string;
  author_display_name: string | null;
  created_at: string;
};

export function useVenueDetails(id: string | null) {
  return useQuery({
    queryKey: ['venues', 'details', id, 'posts'],
    enabled: id !== null,
    queryFn: async (): Promise<VenueDetails | null> => {
      const { data, error } = await supabase.rpc('venue_details', { venue_id: id! });
      if (error) throw error;
      const row = data?.[0];
      if (!row) return null;
      return {
        id: row.id,
        name: row.name,
        kind: row.kind as VenueKind,
        address: row.address,
        city: row.city,
        lng: row.lng,
        lat: row.lat,
        menu: ((row.menu ?? []) as MenuRow[]).map(toMenuItem),
        friendPosts: ((row.friend_posts ?? []) as FriendPostRow[]).map((p) => ({
          id: p.id,
          beerName: p.beer_name,
          authorName: p.author_display_name ?? p.author_username,
          createdAt: p.created_at,
        })),
      };
    },
  });
}

export type BeerVenue = {
  id: string;
  name: string;
  city: string | null;
  postCount: number;
  distanceM: number | null;
};

/** Venues where a beer was logged (only posts I can see), nearest first when `position` is known. */
export function useBeerVenues(beerId: string, position: Position | null, ready: boolean) {
  return useQuery({
    queryKey: ['posts', 'beer-venues', beerId, position],
    enabled: ready,
    queryFn: async (): Promise<BeerVenue[]> => {
      const args = position ? { beer_id: beerId, lng: position.lng, lat: position.lat } : { beer_id: beerId };
      const { data, error } = await supabase.rpc('beer_venues', args);
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        city: r.city,
        postCount: r.post_count,
        distanceM: r.distance_m,
      }));
    },
  });
}
